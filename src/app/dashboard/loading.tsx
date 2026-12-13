import { Skeleton } from "@/components/ui/surfaces";
import { getOwnerTranslator } from "@/lib/i18n/server";

export default async function DashboardLoading() {
  const t = await getOwnerTranslator();
  return <Skeleton label={t("Загружаем раздел кабинета…")} />;
}
