'use client';

import { useState } from 'react';
import { SafeProviderWrapper, useSafe } from '../providers/SafeProvider';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { SessionSettingsModal } from './components/SessionSettingsModal';
import { NotificationPanel } from './components/NotificationPanel';

function SafeLayoutContent({ children }: { children: React.ReactNode }) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [notificationPanelOpen, setNotificationPanelOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const { session } = useSafe();

  return (
    <div className="flex h-screen overflow-hidden">
      {/* Column 1: Sidebar - Fixed width */}
      <Sidebar 
        onSettingsClick={() => setSettingsOpen(true)}
        onNotificationClick={() => setNotificationPanelOpen(!notificationPanelOpen)}
        isNotificationPanelOpen={notificationPanelOpen}
        unreadCount={unreadCount}
      />

      {/* Column 2: Notification Panel - Animated width */}
      <NotificationPanel
        isOpen={notificationPanelOpen}
        onClose={() => setNotificationPanelOpen(false)}
        onUnreadCountChange={setUnreadCount}
        sessionId={session?.id || null}
      />

        {/* Column 3: Main Content - Flexible width */}
        <div className="flex flex-col flex-1 min-w-0">
          <Header />
          
          <main className="flex-1 overflow-y-auto p-6">
            {children}
          </main>
        </div>

      {/* Settings Modal - Controlled externally */}
      <SessionSettingsModal open={settingsOpen} onOpenChange={setSettingsOpen} />
    </div>
  );
}

export default function SafeLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <SafeProviderWrapper>
      <SafeLayoutContent>{children}</SafeLayoutContent>
    </SafeProviderWrapper>
  );
}
