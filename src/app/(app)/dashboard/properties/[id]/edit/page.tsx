import { requireDashboardUser } from "@/lib/auth/guards";
import { getPropertyById } from "@/lib/data/properties";
import { notFound } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { PropertyEditForm } from "@/components/features/property-edit-form";
import Link from "next/link";

export default async function EditPropertyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await requireDashboardUser();
  const property = await getPropertyById(id);
  if (!property) notFound();
  const isOwner = property.ownerId === session.user.id;
  const sameOrg = property.organizationId && property.organizationId === session.activeOrganizationId;
  const isAdmin = session.user.role === "super_admin";
  if (!isOwner && !sameOrg && !isAdmin) notFound();
  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <Link href={`/dashboard/properties/${property.id}`} className="text-sm text-teal-700 hover:underline">← Back to property</Link>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">Edit property</h1>
        <p className="text-slate-600">Update details, price, location, specs, and availability status.</p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Property details</CardTitle>
          <CardDescription>Changes are validated server-side. Status changes are recorded in history.</CardDescription>
        </CardHeader>
        <CardContent>
          <PropertyEditForm property={property} />
        </CardContent>
      </Card>
    </div>
  );
}
