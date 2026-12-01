import { loadStorefront, storefrontMetadata } from '@/engine/server-render';
import { PreviewBridge } from '@/engine/ui/PreviewBridge';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ storeId: string; segments?: string[] }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

async function load(props: Props) {
  const [{ storeId, segments = [] }, search] = await Promise.all([props.params, props.searchParams]);
  const query = new URLSearchParams(Object.entries(search).flatMap(([key, value]) => typeof value === 'string' ? [[key, value]] : [])).toString();
  const previewToken = typeof search.previewToken === 'string' ? search.previewToken : undefined;
  return loadStorefront(storeId, segments, query, previewToken);
}

export async function generateMetadata(props: Props) { return storefrontMetadata(await load(props), true); }
export default async function StorePreviewPage(props: Props) {
  const { storeId } = await props.params;
  const loaded = await load(props);
  return (
    <PreviewBridge
      {...loaded}
      basePath={`/stores/${storeId}`}
      hubOrigin={process.env.NEXT_PUBLIC_HUB_ORIGIN}
    />
  );
}
