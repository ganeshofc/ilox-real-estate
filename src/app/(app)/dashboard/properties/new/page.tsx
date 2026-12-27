import { requireDashboardUser } from "@/lib/auth/guards";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { PropertyForm } from "@/components/features/property-form";

export default async function NewPropertyPage() {
  await requireDashboardUser();
  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Add property</h1>
        <p className="text-slate-600">Create a listing. You can connect Instagram media or upload images after creation (manual upload wiring depends on Supabase Storage configuration).</p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Property details</CardTitle>
          <CardDescription>All fields are validated server-side. Status controls availability in public search.</CardDescription>
        </CardHeader>
        <CardContent>
          <PropertyForm />
        </CardContent>
      </Card>
    </div>
  );
}
