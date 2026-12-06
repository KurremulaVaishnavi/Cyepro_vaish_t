import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { AuthProvider } from "./context/AuthContext";
import { DashboardLayout } from "./layouts/DashboardLayout";
import { AssistantPage } from "./pages/AssistantPage";
import { AuthenticationPage } from "./pages/AuthenticationPage";
import { CapabilitiesPage } from "./pages/CapabilitiesPage";
import { ChatHistoryPage } from "./pages/ChatHistoryPage";
import { DashboardPage } from "./pages/DashboardPage";
import { DeliverablesPage } from "./pages/DeliverablesPage";
import { DocumentsPage } from "./pages/DocumentsPage";
import { ForgotPasswordPage } from "./pages/ForgotPasswordPage";
import { LoginPage } from "./pages/LoginPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { RegisterPage } from "./pages/RegisterPage";
import { SettingsPage } from "./pages/SettingsPage";

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />

          <Route
            path="/"
            element={
              <ProtectedRoute>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="authentication" element={<AuthenticationPage />} />
            <Route path="documents" element={<DocumentsPage />} />
            <Route path="assistant" element={<AssistantPage />} />
            <Route path="assistant/:sessionId" element={<AssistantPage />} />
            <Route path="capabilities" element={<CapabilitiesPage />} />
            <Route path="deliverables" element={<DeliverablesPage />} />
            <Route path="history" element={<ChatHistoryPage />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;
