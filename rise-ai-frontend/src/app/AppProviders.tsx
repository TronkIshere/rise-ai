import {CampaignImageReader} from '@/lib/useCampaignImage';
import {campaignImageBlob} from '@/api/client';
import { useState, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '@/auth/AuthProvider';

export function AppProviders({ children }: { children: ReactNode }) {
  const [client] = useState(() => new QueryClient({
    defaultOptions: { queries: { retry: 1, staleTime: 30_000 } },
  }));
  return (
    <QueryClientProvider client={client}>
      <AuthProvider><CampaignImageReader.Provider value={campaignImageBlob}>{children}</CampaignImageReader.Provider></AuthProvider>
    </QueryClientProvider>
  );
}
