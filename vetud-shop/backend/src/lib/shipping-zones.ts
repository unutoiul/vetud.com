/**
 * Shipping has two sets of prices: the delivery zone that ships to the United States (it also
 * serves Canada and Australia) has its own, and every other zone shares one.
 */
export function isUsZoneOption(option: unknown) {
  const zone = (option as { service_zone?: { geo_zones?: ({ country_code?: string | null } | null)[] | null } | null })
    .service_zone
  return Boolean(zone?.geo_zones?.some((geo) => geo?.country_code === "us"))
}

/** The fields `isUsZoneOption` needs in a shipping option query. */
export const ZONE_COUNTRY_FIELD = "service_zone.geo_zones.country_code"
