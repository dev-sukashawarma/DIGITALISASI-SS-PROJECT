import { LiveMonitoringPage } from '@/components/monitoring/LiveMonitoringPage';

export const metadata = {
  title: 'Live Stock Monitoring - Stok Management',
};

export default function Page() {
  return (
    <main className="w-full min-h-screen bg-suka-surface-warm">
      <LiveMonitoringPage />
    </main>
  );
}
