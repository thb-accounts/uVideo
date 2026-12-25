import { useEffect } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import AppShell from './components/AppShell'
import RequireAuth from './components/RequireAuth'
import { applyUiSettings, readUiSettings } from './lib/uiSettings'
import LegalPage from './pages/LegalPage'
import AuthPage from './pages/AuthPage'
import ContentViewerPage from './pages/ContentViewerPage'
import DashboardPage from './pages/DashboardPage'
import HomePage from './pages/HomePage'
import ProfilePage from './pages/ProfilePage'
import PublicProfilePage from './pages/PublicProfilePage'
import SettingsPage from './pages/SettingsPage'
import UploadPage from './pages/UploadPage'
import BulkUploadPage from './pages/BulkUploadPage'
import VideoPage from './pages/VideoPage'
import ModeratorDashboardPage from './pages/ModeratorDashboardPage'
import EditorPage from './pages/EditorPage'
import SoundboardPage from './pages/SoundboardPage'
import VerificationPage from './pages/VerificationPage'
import AdsAdminPage from './pages/AdsAdminPage'

export default function App() {
  useEffect(() => {
    applyUiSettings(readUiSettings())
  }, [])

  return (
    <Routes>
      <Route path="/privacy" element={<LegalPage policy="privacy" />} />
      <Route path="/terms" element={<LegalPage policy="terms" />} />
      <Route path="/auth" element={<AuthPage />} />
      <Route path="/slims" element={<DashboardPage mobileOnly />} />
      <Route path="/sparks" element={<Navigate to="/blinks" replace />} />
      <Route path="/limitstart" element={<Navigate to="/blinks" replace />} />
      <Route path="/" element={<AppShell />}>
        <Route index element={<HomePage />} />
        <Route path="dashboard" element={<Navigate to="/" replace />} />
        <Route path="blinks" element={<DashboardPage />} />
        <Route path="ads-admin" element={<RequireAuth><AdsAdminPage /></RequireAuth>} />
        <Route path="offline" element={<Navigate to="/?downloads=1" replace />} />
        <Route path="editor" element={<EditorPage />} />
        <Route path="soundboard" element={<SoundboardPage />} />
        <Route path="shorts" element={<Navigate to="/blinks" replace />} />
        <Route path="content/:id" element={<ContentViewerPage />} />
        <Route path="u/:username" element={<PublicProfilePage />} />
        <Route path="channel/:profileId" element={<PublicProfilePage />} />
        <Route path="/video/:id" element={<VideoPage />} />
        <Route
          path="profile"
          element={(
            <RequireAuth>
              <ProfilePage />
            </RequireAuth>
          )}
        />
        <Route
          path="settings"
          element={(
            <RequireAuth>
              <SettingsPage />
            </RequireAuth>
          )}
        />
        <Route
          path="moderation"
          element={(
            <RequireAuth>
              <ModeratorDashboardPage />
            </RequireAuth>
          )}
        />
        <Route
          path="verification"
          element={(
            <RequireAuth>
              <VerificationPage />
            </RequireAuth>
          )}
        />
        <Route
          path="bulk-upload"
          element={<RequireAuth><BulkUploadPage /></RequireAuth>}
        />
        <Route
          path="upload"
          element={(
            <RequireAuth>
              <UploadPage />
            </RequireAuth>
          )}
        />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
