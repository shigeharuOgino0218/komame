import { createBrowserRouter, Navigate } from "react-router"

import { AppLayout } from "@/app/layouts/app-layout"
import { AuthGuard } from "@/app/layouts/auth-guard"
import { LoginPage } from "@/features/auth/login-page"
import { EntryPage } from "@/features/entry/entry-page"
import { SavingsDepositPage } from "@/features/savings/savings-deposit-page"
import { SettingsPage } from "@/features/settings/settings-page"
import { SummaryPage } from "@/features/summary/summary-page"
import { HistoryPage } from "@/features/transactions/history-page"
import { TransactionEditPage } from "@/features/transactions/transaction-edit-page"

export const router = createBrowserRouter([
  { path: "/login", Component: LoginPage },
  {
    Component: AuthGuard,
    children: [
      {
        Component: AppLayout,
        children: [
          { index: true, Component: EntryPage },
          { path: "history", Component: HistoryPage },
          { path: "history/:id/edit", Component: TransactionEditPage },
          { path: "savings/deposit", Component: SavingsDepositPage },
          { path: "summary", Component: SummaryPage },
          { path: "settings", Component: SettingsPage },
        ],
      },
    ],
  },
  { path: "*", element: <Navigate to="/" replace /> },
])
