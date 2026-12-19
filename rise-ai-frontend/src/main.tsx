import React from 'react';
import ReactDOM from 'react-dom/client';
import { RouterProvider } from 'react-router';
import { AppProviders } from '@/app/AppProviders';
import { router } from '@/app/router';
import '@/styles/global.css';
import '@/styles/campaign-discovery.css';
import '@/styles/campaign-flow.css';
import '@/styles/campaign-detail.css';
import '@/styles/dashboard-suite.css';
import '@/styles/functional-pages.css';
import '@/styles/desktop-shell.css';
import '@/styles/admin-operations.css';
import '@/styles/campaign-detail-timeline.css';
import '@/styles/campaign-detail-panels.css';
import '@/styles/be-vietnam-pro.css';
import '@/styles/transparency.css';
import '@/styles/admin-escrow.css';
import '@/styles/donor-dashboard.css';
import '@/styles/donor-chain-disputes.css';
import '@/styles/admin-rule-card.css';
import '@/styles/functional-pages-desktop.css';
import '@/styles/dashboards-desktop.css';
import '@/styles/co-signer.css';
import '@/styles/reconciliation.css';
import '@/styles/activity-journal.css';
import '@/styles/history-anchors.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AppProviders>
      <RouterProvider router={router} />
    </AppProviders>
  </React.StrictMode>,
);
