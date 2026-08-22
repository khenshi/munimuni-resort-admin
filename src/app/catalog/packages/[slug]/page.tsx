import { PackageDetailView } from "./package-detail-view";

export default async function PublicPackageDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <PackageDetailView slug={slug} />;
}
