export type LegacyBusinessSlugRecord = { slug?: string | null; databaseId?: string | null };
export type CurrentBusinessSlugRecord = { id: string; slug: string };

/**
 * Minimal compatibility registry extracted from the retired public GitHub snapshot.
 * Contains only historical slug + stable Supabase business ID; no business profile data.
 * Every alias is resolved only when its exact ID is currently published in Supabase.
 */
export const VERIFIED_LEGACY_BUSINESS_SLUGS: readonly LegacyBusinessSlugRecord[] = [
  {
    "slug": "five-star-hotel-prodution-unit-tillu-road",
    "databaseId": "055024dd-006c-474b-bc16-c40357caf895"
  },
  {
    "slug": "chudary-house-ashiq-hussain",
    "databaseId": "d9afa03c-e210-4f0e-8b0e-5d1b66576f82"
  },
  {
    "slug": "brothers-cafe",
    "databaseId": "9a60e297-aa21-491a-867d-e97be29b6fe6"
  },
  {
    "slug": "shalimar-tent",
    "databaseId": "dce39069-e505-4a9e-acbb-cf099177520f"
  },
  {
    "slug": "food-bar",
    "databaseId": "028dbd2f-831d-42a7-9e95-4d1548c95fab"
  },
  {
    "slug": "ghulam-nabi-resturant",
    "databaseId": "a1f80197-0715-4068-8bd6-c941f5d1bff5"
  },
  {
    "slug": "al-tauheed-restaurant-bar-b-q",
    "databaseId": "902fc995-281d-4ef6-ad45-e12653831685"
  },
  {
    "slug": "dera-salateen-family-restaurant",
    "databaseId": "38e00698-4a64-4614-985b-04539a16a8c8"
  },
  {
    "slug": "al-asar-restaurants",
    "databaseId": "59f5a155-9766-42e8-9116-f44bda4476a9"
  },
  {
    "slug": "cafe-sajawal-restaurant",
    "databaseId": "f652fec4-4554-44a9-b402-59bcf4f7f87e"
  },
  {
    "slug": "spice-and-grill",
    "databaseId": "69446e10-5260-43f3-934c-c6ca7972caa8"
  },
  {
    "slug": "chaaye-grill",
    "databaseId": "95b76fd6-139e-4251-933a-b9e16cbf7cde"
  },
  {
    "slug": "hashim-fish-tikka-bar-bq",
    "databaseId": "7c34abc8-3ded-4cf4-86b6-5e2993bf4a40"
  },
  {
    "slug": "arfat-restaurant",
    "databaseId": "39616639-3c4e-4317-9c91-4ecf2f1f4647"
  },
  {
    "slug": "qaswa-cafe",
    "databaseId": "0cefaa64-81bd-4620-a3b7-8cf24773c500"
  },
  {
    "slug": "karachi-wala-restaurant-carters",
    "databaseId": "deeb9358-13e7-44f2-be4d-06b6f1f2dff0"
  },
  {
    "slug": "karachi-refreshment",
    "databaseId": "45ca115b-8d21-4ab8-86a8-ee4ca58a01f9"
  },
  {
    "slug": "zaiqa-restaurant-sdk",
    "databaseId": "ecbbb354-6494-4ff1-8f83-a97ade32167a"
  },
  {
    "slug": "new-age-restaurant",
    "databaseId": "5ecae625-227d-4ab5-8201-22faf2689bc4"
  },
  {
    "slug": "naz-restaurant",
    "databaseId": "e4f8b971-ba97-4764-aae3-2b49326edf0e"
  },
  {
    "slug": "al-barkat-pulao-and-tea-restaurant",
    "databaseId": "70f44a68-f4b6-4fe7-bc9c-18244bbfdd77"
  },
  {
    "slug": "kashmir-mahal-restaurant",
    "databaseId": "f0e8256b-4493-4362-b7da-ea3673093cd7"
  },
  {
    "slug": "midway-hotel-restaurant",
    "databaseId": "36d37acb-c3ce-476d-adb4-df142af8d1ac"
  },
  {
    "slug": "tom-n-jerry-ice-bar-restaurant",
    "databaseId": "f897db93-3b98-4495-8a83-e50648650263"
  },
  {
    "slug": "paradise-bbq-restaurant",
    "databaseId": "e17c83f3-1236-41f2-99ee-35802ddc5ad7"
  },
  {
    "slug": "al-madina-karahi-gosht",
    "databaseId": "b5bad2de-076f-404c-915b-cf7c9f54bdb0"
  },
  {
    "slug": "the-food-cafe-pizza-press",
    "databaseId": "9ff4cbde-b2ed-42bd-a07a-70ac9562d3f9"
  },
  {
    "slug": "al-mashoor-guddu-karahi-gosht-barbecue-restaurant",
    "databaseId": "a4af2a97-cc61-4cc9-80be-bd703c68d718"
  },
  {
    "slug": "mohammad-irfan-restaurant",
    "databaseId": "418ddb55-f68c-46ee-9bdc-b49631d52ad7"
  },
  {
    "slug": "turkish-wrap",
    "databaseId": "2eb9fec3-5ec9-4ad4-88f7-1ea3b8f87a9d"
  },
  {
    "slug": "potatopia",
    "databaseId": "af28db2b-17ab-4572-943a-f50e8405e0a4"
  },
  {
    "slug": "the-food-capital",
    "databaseId": "982e479c-bae3-495d-b37e-35113a1646ab"
  },
  {
    "slug": "chaaye-pani",
    "databaseId": "4103d2af-137b-4c11-ba1b-0a959b6dd6d9"
  },
  {
    "slug": "redroster",
    "databaseId": "832db87c-a6c2-4fb0-92f3-01e1b113673f"
  },
  {
    "slug": "hot-chicks-sadiqabad",
    "databaseId": "de6bd1b9-7152-4b6e-b4b1-8497150c008a"
  },
  {
    "slug": "gn-bbq-sijji-house",
    "databaseId": "49481da4-15cf-40b2-a13d-6b51587b89eb"
  },
  {
    "slug": "cafe-noor",
    "databaseId": "5d177f9c-4c1a-47d3-b4df-e835643f7c95"
  },
  {
    "slug": "bismillah-hotel",
    "databaseId": "0a3fef12-ff69-4510-bf5c-99f2f8fa7866"
  },
  {
    "slug": "lazat-cafe",
    "databaseId": "2b72aa13-39a5-46ad-926a-e7264d8a0b2e"
  },
  {
    "slug": "new-solangi-hotel-dhaba",
    "databaseId": "cde2c875-163d-46f5-b998-656dfe481072"
  },
  {
    "slug": "habib-pizza-hot",
    "databaseId": "a0a8fb54-70c0-485e-b250-630d7cc8c24a"
  },
  {
    "slug": "qalandri-saraye-haq-bahoo-hotel",
    "databaseId": "85f9c326-630f-444b-9182-182052c3ce88"
  },
  {
    "slug": "amjad-malik-cafe-club",
    "databaseId": "e3a941d6-4e01-4e38-8d45-2ef99267185b"
  },
  {
    "slug": "dream-burger",
    "databaseId": "909146df-0fac-4d5a-8938-43c3e5a6ecfe"
  },
  {
    "slug": "al-haseeb-jaan-bannu-beef-pulao",
    "databaseId": "b3d40c8b-071c-4bc7-89e7-4212c526a95c"
  },
  {
    "slug": "al-rehman-hotel",
    "databaseId": "a66f9db2-cf27-4d35-9752-6795740b66e0"
  },
  {
    "slug": "bonfire-pizza-kitchen",
    "databaseId": "6d08110c-39cc-4811-977d-f8ec2d841387"
  },
  {
    "slug": "quetta-chacha-hotel-and-nashta-point",
    "databaseId": "84570b83-34e1-4ed0-b426-81649b04cc45"
  },
  {
    "slug": "qadri-burger-refreshment-shop",
    "databaseId": "cdefaf4c-7ecc-4289-9420-954aeb552404"
  },
  {
    "slug": "cafe-hamdan",
    "databaseId": "0b3370b5-b9af-4196-b2ae-5e8d5680f908"
  },
  {
    "slug": "pakiza-refreshment",
    "databaseId": "84f4d70e-0aa5-4794-ac93-3f7c87afc7e2"
  },
  {
    "slug": "sajawal-lawn-restaurant",
    "databaseId": "c86c24a7-9eb7-4811-b053-02099fce276e"
  },
  {
    "slug": "cafe-haq-baho-hotel",
    "databaseId": "2dac6c20-1307-4cf5-830a-c8877215c87f"
  },
  {
    "slug": "gn-bast-hotel",
    "databaseId": "ff583f9d-c43d-425f-9144-e7fa14e2da14"
  },
  {
    "slug": "mehmood-refreshment-corner",
    "databaseId": "d7b0df03-5588-4ed6-9d07-0eccc20515de"
  },
  {
    "slug": "happy-bhai",
    "databaseId": "c097299f-7f4e-4087-8c8d-4ef65f4b2ea2"
  },
  {
    "slug": "pizza-in-town",
    "databaseId": "20bce4f8-efe2-44cd-ad08-62d154d9efd2"
  },
  {
    "slug": "desi-dera",
    "databaseId": "d1ffd447-89c1-49e8-806c-fbbd07cae850"
  },
  {
    "slug": "altaj-hotel",
    "databaseId": "a8db3b8c-97fc-49c8-a3c0-cb396e37b126"
  },
  {
    "slug": "bismillah-cafy",
    "databaseId": "4062d1ec-cd05-48cb-8a50-946e7ab85ab4"
  },
  {
    "slug": "lahori-chicken-shawarma",
    "databaseId": "7b1db876-49df-45a1-9774-b3b869efe303"
  },
  {
    "slug": "chambers-cafe",
    "databaseId": "77f2eeda-614c-48f8-8fab-c726ebccac83"
  },
  {
    "slug": "usama",
    "databaseId": "59b0ee90-5ab7-4d44-b4c6-b4e3a541158e"
  },
  {
    "slug": "asum-of-taste",
    "databaseId": "b72cccff-77cd-4859-b018-91785d6287a7"
  },
  {
    "slug": "kpk-shanwari-chapli-kabab",
    "databaseId": "0e8351e7-e8ee-44bc-99d9-4904aba7744f"
  },
  {
    "slug": "pizza-king-by-qadri-refreshment",
    "databaseId": "4786e70b-aee0-4030-98b4-1ddf4db5f1db"
  },
  {
    "slug": "bissmillah-shanwari-koyla-karahi",
    "databaseId": "0fdb2d2f-5935-4c79-9116-8005279134df"
  },
  {
    "slug": "lahore-naan-kulcha-shop",
    "databaseId": "bdefe1b4-0f13-409a-b54b-71ad9d16daca"
  },
  {
    "slug": "bismillah-chicken-shawarma",
    "databaseId": "83ceecfa-243d-423c-8834-5f98ef44a5e7"
  },
  {
    "slug": "zainab-tandoori-cafe",
    "databaseId": "cb79026d-9ca0-49ca-98dd-246097ee3214"
  },
  {
    "slug": "shama-juice-point",
    "databaseId": "c892e360-7301-4f3f-ac38-a7b4bbd55e4f"
  },
  {
    "slug": "al-haseeb-jan-beef-pulao",
    "databaseId": "e6bf99f3-9d9e-434b-b0a1-a191e23363ed"
  },
  {
    "slug": "salar-foods-catering-services",
    "databaseId": "70e6895d-a762-4026-9009-948f13aee913"
  },
  {
    "slug": "karachi-pak-ghazi-biryani-and-pakwan-centre",
    "databaseId": "08b679f4-fa3f-4505-b765-2c4d4b6a3171"
  },
  {
    "slug": "rehan-burger-shop",
    "databaseId": "1f006d2e-2415-405e-8b2d-838a853026d1"
  },
  {
    "slug": "al-jannat-food-point",
    "databaseId": "0353778b-6b98-40a6-b0a9-fde757542a09"
  },
  {
    "slug": "flavory-fries",
    "databaseId": "21b3b1d9-c4de-4ed1-8eac-598c4a50f77a"
  },
  {
    "slug": "teapot",
    "databaseId": "ac3a629d-f928-4fe7-a7b2-489dcf6980c5"
  },
  {
    "slug": "parwana-refresment-shop",
    "databaseId": "03ff854f-e25d-42ee-9d7e-bcfd767e8578"
  },
  {
    "slug": "new-almaida-fast-food",
    "databaseId": "898a2b69-d8d5-42a7-98a8-344638160e0d"
  },
  {
    "slug": "kamsque-cafe",
    "databaseId": "c39c8da8-8474-463a-a107-231710f75c64"
  },
  {
    "slug": "saeedi-burger-shawarma",
    "databaseId": "13205572-4b84-4c84-9338-9342fb61fb69"
  },
  {
    "slug": "the-pie-pizza",
    "databaseId": "efd27ec0-a148-4e7f-8388-30d79eb05e00"
  },
  {
    "slug": "al-noor-garden-hotel-restaurant-sdk",
    "databaseId": "37459d96-c7a4-4f77-97c5-a96496e0f369"
  },
  {
    "slug": "bin-taj-food-point",
    "databaseId": "d90cbd4a-d864-4505-8be0-0f4596f99585"
  },
  {
    "slug": "majid",
    "databaseId": "251286ed-8b5a-4177-9ad9-78821dc01d2a"
  },
  {
    "slug": "broast-roll",
    "databaseId": "d77ecbfb-4803-48b0-b8bf-8d2c8d6fae8c"
  },
  {
    "slug": "sheeren-mehal-hotel-and-resturant",
    "databaseId": "cc9fd879-55c1-44a9-88e0-aea6f589cf89"
  },
  {
    "slug": "malik-shafiq-jalal-studio",
    "databaseId": "45a373e4-9aec-437f-a703-4d8ccefb47e6"
  },
  {
    "slug": "eman-biryani",
    "databaseId": "7938238c-baa6-4a3e-8752-4f044a85b541"
  },
  {
    "slug": "own-cold-corner",
    "databaseId": "9fa6ab6c-c362-44c9-bfa7-f3dc70c255f7"
  },
  {
    "slug": "mr-vada-pav-main-branch-melad-chock",
    "databaseId": "3a5953e1-4431-40f2-991b-2b03ab3d31a8"
  },
  {
    "slug": "ali-hajveri-naan-shop",
    "databaseId": "39f8c99c-b0e2-416a-8b1f-41eb66a14787"
  },
  {
    "slug": "hafiz-lahorei-shawarma-point",
    "databaseId": "66ccb5f4-bf5f-464f-a977-4e8c8f7aa2e8"
  },
  {
    "slug": "ali-refreshment",
    "databaseId": "91040564-afa7-4ef0-84b4-09abed93571a"
  },
  {
    "slug": "afzal-chicken-shop",
    "databaseId": "d51afaac-abed-4e05-8932-757d42b235e9"
  },
  {
    "slug": "pizza-burger-king",
    "databaseId": "bfc463aa-a37c-43b7-8645-c595751b2f34"
  },
  {
    "slug": "bilal-mobile-and-net-cafe-2yyhs4",
    "databaseId": "45489da2-d492-445b-9026-bff5debcf440"
  },
  {
    "slug": "owxome-mirza-mobile-shop-oasng4",
    "databaseId": "90314be8-f380-4a65-8de3-923662c0602d"
  },
  {
    "slug": "zia-mobile-shope-and-cold-corner-fqodye",
    "databaseId": "af68824e-bb43-452a-9713-62725f417860"
  },
  {
    "slug": "master-mobile-point-csuuym",
    "databaseId": "ed01f8f3-a8cc-40ce-8f04-ef6c8f6fde7e"
  },
  {
    "slug": "mirza-and-brothers-mobile-shop-3k3lnc",
    "databaseId": "8d90b8b6-1ae4-4b34-b5c7-6c2eda84de68"
  },
  {
    "slug": "mobile-world-ysom3g",
    "databaseId": "3a15aa83-a740-4bdb-9614-424745209aa7"
  },
  {
    "slug": "don-mobile-shop-pikurc",
    "databaseId": "df171b06-849d-4a4b-ab15-9e92923418a3"
  },
  {
    "slug": "mobile-land-jh8vf0",
    "databaseId": "a8edb71d-9aea-4a87-b803-0d8d0eac0a49"
  },
  {
    "slug": "fone-zone-mobiles-jech4u",
    "databaseId": "26f12c39-93e4-4441-aa10-8f1389a6b900"
  },
  {
    "slug": "faisal-mobile-q3jysm",
    "databaseId": "229e8440-2ec0-480f-a9a8-c5809ca147a7"
  },
  {
    "slug": "raza-mobiles-shop-gaming-zone-5wnc8w",
    "databaseId": "7c14b9f1-82fb-4448-8204-ec0f92cf1169"
  },
  {
    "slug": "hafiz-mobile-shop-gdv0yu",
    "databaseId": "95ab47e4-154e-478f-a9b6-233d7fb6e827"
  },
  {
    "slug": "prince-mobile-repairing-lab-i6agbi",
    "databaseId": "e586358b-d822-4682-9b6e-945c6e1a0e46"
  },
  {
    "slug": "a2z-mobile-shop-vfjbuw",
    "databaseId": "77c3f605-0299-4bc4-a2c5-556718a960d3"
  },
  {
    "slug": "az-mobile-shop-o7fxr8",
    "databaseId": "d7fc9125-14c6-49ca-a3b6-2674af07e66a"
  },
  {
    "slug": "zubair-mobile-shop-qngktw",
    "databaseId": "5d002cdc-9567-4e09-a53e-25f25692f593"
  },
  {
    "slug": "galaxy-mobiles-ppad7i",
    "databaseId": "d3c1732f-1afe-486b-a333-a7bb9ee003fb"
  },
  {
    "slug": "jaber-mobile-accessories-tbipla",
    "databaseId": "59f08f68-18e5-4be1-b4e0-207c4c523961"
  },
  {
    "slug": "raza-mobile-shop-tcv4fm",
    "databaseId": "5b3c2fe0-ac0f-44fc-b3fd-5dab015ade5d"
  },
  {
    "slug": "bilal-mobile-shop-kzx594",
    "databaseId": "03a8c0d1-f6df-4b22-bcbd-17790fbbc903"
  },
  {
    "slug": "mudaser-bilal-shose-sp7utk",
    "databaseId": "db5f44bf-bd72-4632-8501-fd71394011d5"
  },
  {
    "slug": "bilal-shoe-qvvjue",
    "databaseId": "0da79f6d-b62a-4ea6-9641-610a5bae6ae2"
  },
  {
    "slug": "lal-khan-shoes-ha9e4i",
    "databaseId": "24322728-63ea-4b1b-b839-cbb9334a4e3e"
  },
  {
    "slug": "roshan-shoes-shop-bs0rrq",
    "databaseId": "973cc756-57f0-4f2e-a319-708cc8e4b011"
  },
  {
    "slug": "shoes-club-ufxn74",
    "databaseId": "5aa59a50-2e5b-489e-8bbd-9af02d8aa6d4"
  },
  {
    "slug": "welcome-shoes-and-cgeneral-stor-uvvwfi",
    "databaseId": "db5697d2-f01f-4867-8e38-d13af87e634c"
  },
  {
    "slug": "the-inspire-business-academy-sadiqabad-4x0",
    "databaseId": "0d14d4af-6434-4b3c-aec3-3de0bb669a51"
  },
  {
    "slug": "bakhtawar-memorial-hospital-hkl",
    "databaseId": "b880b4ec-8196-4c96-81a0-ddd9f61efd9d"
  },
  {
    "slug": "-fja",
    "databaseId": "481327d9-8077-41a7-ba78-53b83eccf0d0"
  },
  {
    "slug": "-rvi",
    "databaseId": "7b05dec9-21ad-462c-a000-11d37791f8a4"
  }
];

/** Return a stable ID only when a legacy slug maps to exactly one historical record. */
export function findLegacyBusinessDatabaseId(
  legacyRecords: readonly LegacyBusinessSlugRecord[],
  requestedSlug: string,
): string | null {
  const ids = new Set(
    legacyRecords
      .filter((record) => record.slug?.trim() === requestedSlug)
      .map((record) => record.databaseId?.trim())
      .filter((id): id is string => Boolean(id)),
  );
  return ids.size === 1 ? [...ids][0] : null;
}

/** Build aliases only when a historical slug maps unambiguously to a currently published row. */
export function buildBusinessSlugAliasMap(
  legacyRecords: readonly LegacyBusinessSlugRecord[],
  publishedBusinesses: readonly CurrentBusinessSlugRecord[],
): Map<string, string> {
  const publishedById = new Map(publishedBusinesses.map((business) => [business.id, business]));
  const candidates = new Map<string, Set<string>>();
  for (const record of legacyRecords) {
    const legacySlug = record.slug?.trim();
    const databaseId = record.databaseId?.trim();
    if (!legacySlug || !databaseId) continue;
    const current = publishedById.get(databaseId);
    if (!current || current.slug === legacySlug) continue;
    const targets = candidates.get(legacySlug) ?? new Set<string>();
    targets.add(current.slug);
    candidates.set(legacySlug, targets);
  }
  const aliases = new Map<string, string>();
  for (const [legacySlug, targets] of candidates) {
    if (targets.size === 1) aliases.set(legacySlug, [...targets][0]);
  }
  return aliases;
}

/** Prefer canonical slugs; use an alias only when its published target exists. */
export function resolveBusinessBySlug<T extends { slug: string }>(
  businesses: readonly T[], requestedSlug: string, aliases: ReadonlyMap<string, string>,
): T | null {
  const current = businesses.find((business) => business.slug === requestedSlug);
  if (current) return current;
  const canonicalSlug = aliases.get(requestedSlug);
  if (!canonicalSlug) return null;
  return businesses.find((business) => business.slug === canonicalSlug) ?? null;
}
