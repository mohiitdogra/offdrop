# offdrop

Asynchronous file transfer web application for sending file bundles directly to a recipient's unique handle (`@handle`) without requiring simultaneous online presence.

**Live Application:** https://gooffdrop.vercel.app | **Repository:** https://github.com/mohiitdogra/offdrop

---

## 1. Overview

`offdrop` eliminates the need to share temporary links or stay online simultaneously to exchange files. Users register an account, claim a unique `@handle`, and drop file bundles directly into another user's inbox. Recipients can log in later to view, claim, and download their incoming bundles before automated expiration clears the files from storage.

## 2. Core Features

- **Unique `@handle` Addressing:** Send files directly to any registered user's handle with real-time availability validation during signup.
- **Bundled File Uploads:** Group up to **5 files** into a single drop (up to **25 MB** per file and **50 MB** total per transfer) with optional bundle titles and descriptions.
- **Asynchronous Inbox & Claiming:** Recipients access pending drops on their own schedule, download individual files or bundles, and track download counts.
- **Sender Controls:** View sent transfer statuses and cancel unclaimed pending drops at any time.
- **Automated Expiration & Cleanup:** Background hosted worker runs every **15 minutes** to purge expired transfers and reclaim server disk space automatically.
- **JWT Authentication:** Stateless bearer-token authentication for user registration, login, and session verification.

## 3. Architecture & How It Works

1. **Authentication:** Users register with a unique handle and credentials, receiving a signed JSON Web Token (JWT) used to authorize subsequent API requests.
2. **Creating a Drop:** The sender enters a recipient's `@handle`, attaches up to 5 files (within the 25 MB/file and 50 MB/bundle limits), and submits the multipart payload to the .NET 10 backend.
3. **Storage & Metadata:** The backend validates the recipient handle and file constraints, stores file metadata in PostgreSQL (Supabase), and persists the uploaded files on the server filesystem.
4. **Claiming & Downloading:** When the recipient logs in, pending drops appear in their inbox. Once claimed or downloaded, the transfer enters a 24-hour active download window.
5. **Background Cleanup:** A .NET `IHostedService` background job wakes every 15 minutes to delete expired unclaimed drops (older than 3 days) and expired claimed drops (older than 24 hours).

## 4. Tech Stack

| Layer | Technology |
| :--- | :--- |
| Frontend | React, TypeScript, Vite |
| Backend | .NET 10 Web API (C#), ASP.NET Core |
| ORM & Database | Entity Framework Core, Npgsql, PostgreSQL (Supabase) |
| Authentication | JWT Bearer Authentication |
| Background Workers | .NET Hosted Services (`IHostedService`) |
| Frontend Hosting | Vercel |
| Backend Hosting | MonsterASP.NET (IIS) |

## 5. Repository Structure

```text
offdrop/
├── .gitignore
├── README.md
├── offdrop-frontend/           # React + TypeScript client application
│   ├── public/                 # Static assets
│   ├── src/                    # Components, pages, API client, and styles
│   ├── index.html
│   ├── package.json
│   └── vite.config.ts
└── offdrop-Backend/            # .NET 10 Web API
    ├── BackgroundJobs/         # Scheduled cleanup worker for expired drops
    ├── Controllers/            # Auth and transfer REST endpoints
    ├── Data/                   # EF Core DbContext and PostgreSQL migrations
    ├── DTOs/                   # Request and response data transfer objects
    ├── Entities/               # Database models (Users, Transfers, TransferFiles)
    ├── Services/               # Core transfer, file storage, and auth business logic
    ├── Program.cs              # App startup, DI, CORS, and middleware pipeline
    ├── appsettings.json        # Base configuration
    └── web.config              # IIS hosting and environment configuration
```

## 6. Prerequisites

- **.NET 10 SDK** (from [dotnet.microsoft.com/download](https://dotnet.microsoft.com/download))
- **Node.js** (v18 or higher) and `npm`
- **PostgreSQL** database (local instance or hosted via Supabase)
- **EF Core CLI tools** (optional, for running migrations): `dotnet tool install --global dotnet-ef`

## 7. Environment Variables & Configuration

### Backend (`offdrop-Backend`)

Configure `appsettings.Development.json` for local development or set environment variables (`web.config` or hosting environment) in production:

```json
{
  "ConnectionStrings": {
    "DefaultConnection": "Host=your-db-host;Port=5432;Database=postgres;Username=your-user;Password=your-password;SSL Mode=Require;Trust Server Certificate=true"
  },
  "Jwt": {
    "Key": "your-strong-secret-signing-key-at-least-32-chars",
    "Issuer": "offdrop",
    "Audience": "offdrop-client"
  },
  "AllowedOrigins": "http://localhost:5173"
}
```

| Configuration Key | Description |
| :--- | :--- |
| `ConnectionStrings:DefaultConnection` | PostgreSQL connection string |
| `Jwt:Key` | Secret key used to sign and verify JWT tokens |
| `Jwt:Issuer` | Token issuer identifier |
| `Jwt:Audience` | Intended token audience |
| `AllowedOrigins` | Comma-separated or single allowed frontend origin for CORS |

### Frontend (`offdrop-frontend`)

Create a `.env` file in `offdrop-frontend/` containing the backend API base URL (with no trailing slash):

```env
VITE_API_URL=http://localhost:5177
```

## 8. Local Development Setup

### Step 1: Clone the Repository

```bash
git clone https://github.com/mohiitdogra/offdrop.git
cd offdrop
```

### Step 2: Start the Backend API

Navigate to the backend folder, restore packages, apply database migrations, and run the server (defaults to the local port in `Properties/launchSettings.json`, such as `http://localhost:5177`):

```bash
cd offdrop-Backend
dotnet restore
dotnet ef database update
dotnet run
```

### Step 3: Start the Frontend Client

Open a new terminal window, install Node dependencies, and launch the Vite development server at `http://localhost:5173`:

```bash
cd offdrop-frontend
npm install
npm run dev
```

## 9. Database Migrations

The backend uses Entity Framework Core with `Npgsql.EntityFrameworkCore.PostgreSQL`. Use the commands below inside `offdrop-Backend/` to manage schema updates:

```bash
# Apply existing migrations to the target database
dotnet ef database update

# Create and apply a new migration after modifying Entities
dotnet ef migrations add <MigrationName>
dotnet ef database update
```

## 10. API Reference

### Authentication Endpoints (`/api/auth`)

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | No | Register a new account and claim a unique `@handle` |
| `POST` | `/api/auth/login` | No | Authenticate credentials and return a JWT token |
| `GET` | `/api/auth/me` | Yes | Get the currently authenticated user's profile |
| `GET` | `/api/auth/check-handle/{handle}` | No | Check whether a `@handle` is available |

### Transfer Endpoints (`/api/transfers`)

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/transfers` | Yes | Upload a new file bundle (`multipart/form-data`) to a recipient handle |
| `GET` | `/api/transfers` | Yes | Retrieve incoming and outgoing transfers for the current user |
| `GET` | `/api/transfers/{id}` | Yes | Retrieve details and file list for a specific transfer |
| `GET` | `/api/transfers/{id}/files/{fileId}` | Yes | Download a specific file from a transfer bundle |
| `DELETE` | `/api/transfers/{id}` | Yes | Cancel and delete an unclaimed outgoing transfer |

## 11. Transfer Lifecycle & Storage Limits

| Rule / Constraint | Configured Limit / Behavior |
| :--- | :--- |
| **Max Files per Transfer** | 5 files per drop |
| **Max Individual File Size** | 25 MB per file |
| **Max Total Bundle Size** | 50 MB per transfer submission |
| **Unclaimed Expiration Window** | 3 days from creation |
| **Post-Claim Download Window** | 24 hours after initial claim |
| **Background Cleanup Interval** | Runs automatically every 15 minutes |

## 12. Production Deployment

### Frontend (Vercel)

1. Import the GitHub repository into Vercel and set the **Root Directory** to `offdrop-frontend`.
2. Set the build command to `npm run build` and output directory to `dist`.
3. Add the environment variable `VITE_API_URL` pointing to your deployed backend API URL.

### Backend (MonsterASP.NET / IIS)

1. Publish the .NET 10 project in Release mode: `dotnet publish -c Release -o ./publish` inside `offdrop-Backend/`.
2. Configure production environment variables (`ConnectionStrings__DefaultConnection`, `Jwt__Key`, `AllowedOrigins`) in `web.config` or the hosting control panel.
3. Upload the published build artifacts to the IIS site root and verify write permissions on the upload storage directory.
