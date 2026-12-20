'use client';

import { PlanPanel, useSubscription } from '@/components/account/billing-panels';

export default function SettingsBillingPage() {
  const subscription = useSubscription();
  return <PlanPanel subscription={subscription} />;
}
