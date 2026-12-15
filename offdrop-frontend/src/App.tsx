import { Loader2 } from 'lucide-react';
import { AuthScreen } from './components/authScreen/AuthScreen';
import { BrandLogo } from './components/brandLogo/BrandLogo';
import { Dashboard } from './components/dashboard/Dashboard';
import { useAuth } from './context/AuthContext';

export default function App() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-[#FAFAFA] dark:bg-[#09090B] text-zinc-500 dark:text-zinc-400 px-4">
        <BrandLogo size="lg" animated />
        <div className="flex items-center gap-2 text-xs font-medium">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-zinc-700 dark:text-zinc-300" />
          <span>Loading your workspace...</span>
        </div>
      </div>
    );
  }

  return user ? <Dashboard /> : <AuthScreen />;
}
