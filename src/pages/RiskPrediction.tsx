import { DashboardLayout } from '@/components/DashboardLayout';
import { RiskPredictionDashboard } from '@/components/RiskPredictionDashboard';

export default function RiskPrediction() {
  return (
    <DashboardLayout title="Risk Prediction & What-If">
      <RiskPredictionDashboard />
    </DashboardLayout>
  );
}
