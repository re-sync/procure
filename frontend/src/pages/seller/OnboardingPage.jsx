import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import apiClient from '../../api/client.js';
import OnboardingCategories from '../../components/organisms/OnboardingCategories.jsx';

/**
 * Seller onboarding route. Shows the category bubble picker right after registration,
 * saves the picks to the seller's own store, then continues to the shop setup tour.
 *
 * Route: add <Route path="/seller/onboarding" element={<OnboardingPage />} /> in App.jsx,
 * and make RegisterPage navigate to "/seller/onboarding" after a successful register.
 */
export default function OnboardingPage() {
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);

  const goToSetup = () => navigate('/seller/setup', { replace: true });

  const handleComplete = async (labels) => {
    setSaving(true);
    try {
      await apiClient.patch('/stores/me', { categories: labels });
    } catch (e) {
      // The picks are a convenience, not a gate. If saving fails (e.g. the backend
      // `categories` field isn't wired yet), don't trap the seller here.
      console.error('Gagal menyimpan kategori:', e);
    } finally {
      setSaving(false);
      goToSetup();
    }
  };

  return (
    <OnboardingCategories
      saving={saving}
      onComplete={handleComplete}
      onSkip={goToSetup}
    />
  );
}