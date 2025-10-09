import { DashboardLayout } from '@/components/DashboardLayout';
import { ProfileCompletion } from '@/components/ProfileCompletion';

export default function Profile() {
  return (
    <DashboardLayout title="Profile">
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-primary bg-clip-text text-transparent">My Profile</h1>
          <p className="text-muted-foreground">Complete your profile for better AI recommendations</p>
        </div>

        <ProfileCompletion />
      </div>
    </DashboardLayout>
  );
}
