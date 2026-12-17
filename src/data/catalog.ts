import type {
  CategoryDefinition,
  CouponDefinition,
  DepartmentId,
  Product,
  ProductReviewBreakdown,
  ProductSegmentId,
  WholesaleTier,
} from '../types/store';
import smartphoneImg from '../assets/images/wecom_tech_smartphone_1797261056032.jpg';
import headphonesImg from '../assets/images/wecom_tech_headphones_1797261052023.jpg';
import watchImg from '../assets/images/product_reloj_minimal_1797260518244.jpg';
import blazerImg from '../assets/images/hero_editorial_lookbook_1797260515050.jpg';
import linenShirtImg from '../assets/images/product_camisa_lino_1797260516885.jpg';
import espressoImg from '../assets/images/wecom_electro_espresso_1797261052623.jpg';
import ceramicSetImg from '../assets/images/product_kit_ceramica_1797260517149.jpg';
import sneakerImg from '../assets/images/wecom_footwear_sneaker_1797261054407.jpg';
import sunglassesImg from '../assets/images/product_gafas_acetato_1797260514334.jpg';
import crossbodyImg from '../assets/images/product_bolso_cuero_1797260515646.jpg';
import duffelImg from '../assets/images/wecom_carry_duffel_1797261056099.jpg';
import botanicImg from '../assets/images/wecom_botanic_planter_1797261054765.jpg';
import perfumeSauvageImg from '../assets/images/perfume_sauvage_edp_1797523122361.jpg';
import perfumeBloomImg from '../assets/images/perfume_bloom_oriental_1797523123065.jpg';
import petFeederImg from '../assets/images/pet_feeder_ceramic_oak_1797523124242.jpg';
import woodBlocksImg from '../assets/images/wood_blocks_montessori_1797523123280.jpg';
import torqueToolsImg from '../assets/images/torque_tools_crv_set_1797523122871.jpg';
import deskOrganizerImg from '../assets/images/desk_organizer_slate_1797523125329.jpg';
import bomberJacketImg from '../assets/images/mens_bomber_jacket_studio_1797530856467.jpg';
import midiDressImg from '../assets/images/womens_linen_midi_dress_1797530854293.jpg';
import mensWalletImg from '../assets/images/mens_leather_bifold_wallet_1797530857063.jpg';
import womensToteImg from '../assets/images/womens_structured_tote_bag_1797530856370.jpg';
import tableLampImg from '../assets/images/home_sculptural_table_lamp_1797530857068.jpg';
import serumBottleImg from '../assets/images/skincare_amber_serum_bottle_1797530857107.jpg';
import teeHeavySvg from '../assets/products/tee_heavy_300g.svg';
import kettleGooseneckSvg from '../assets/products/kettle_gooseneck_pid.svg';
import coffeeScaleSvg from '../assets/products/coffee_scale_usbc.svg';
import travertineCoastersSvg from '../assets/products/travertine_coasters.svg';
import urbanRunnerSvg from '../assets/products/urban_runner_sneaker.svg';
import shoeCareKitSvg from '../assets/products/shoe_care_kit.svg';
import blueblockGlassesSvg from '../assets/products/blueblock_glasses.svg';
import foldingEyewearCaseSvg from '../assets/products/folding_eyewear_case.svg';
import rfidCardholderSvg from '../assets/products/rfid_leather_cardholder.svg';
import brassMisterSvg from '../assets/products/brass_plant_mister.svg';
import carbonShearsSvg from '../assets/products/carbon_pruning_shears.svg';
import acquaCitrusSvg from '../assets/products/acqua_citrus_edt.svg';
import womensIvoryBlazerSvg from '../assets/products/womens_ivory_blazer.svg';
import linenShirtWhiteSvg from '../assets/products/linen_shirt_white.svg';
import slimChinoPantsSvg from '../assets/products/slim_chino_pants.svg';
import heavyweightHoodieSvg from '../assets/products/heavyweight_hoodie.svg';
import whiteCourtSneakersSvg from '../assets/products/white_court_sneakers.svg';
import womensStraightJeansSvg from '../assets/products/womens_straight_jeans.svg';
import womensSatinBlouseSvg from '../assets/products/womens_satin_blouse.svg';
import womensKnitSetSvg from '../assets/products/womens_knit_set.svg';
import womensLeatherBootsSvg from '../assets/products/womens_leather_boots.svg';
import mensChronoWatchSvg from '../assets/products/mens_chrono_watch.svg';
import mensReversibleBeltSvg from '../assets/products/mens_reversible_belt.svg';
import mensUrbanBackpackSvg from '../assets/products/mens_urban_backpack.svg';
import mensStructuredCapSvg from '../assets/products/mens_structured_cap.svg';
import womensGoldNecklaceSvg from '../assets/products/womens_gold_necklace.svg';
import womensGoldHoopsSvg from '../assets/products/womens_gold_hoops.svg';
import womensCateyeGlassesSvg from '../assets/products/womens_cateye_glasses.svg';
import womensSlimWatchSvg from '../assets/products/womens_slim_watch.svg';
import womensSilkScarfSvg from '../assets/products/womens_silk_scarf.svg';
import homeCottonBeddingSvg from '../assets/products/home_cotton_bedding.svg';
import homeFrenchPressSvg from '../assets/products/home_french_press.svg';
import homeCeramicDinnerwareSvg from '../assets/products/home_ceramic_dinnerware.svg';
import homeWaffleThrowSvg from '../assets/products/home_waffle_throw.svg';
import homeReedDiffuserSvg from '../assets/products/home_reed_diffuser.svg';
import techMechanicalKeyboardSvg from '../assets/products/tech_mechanical_keyboard.svg';
import techVerticalMouseSvg from '../assets/products/tech_vertical_mouse.svg';
import techPowerbank20kSvg from '../assets/products/tech_powerbank_20k.svg';
import techFabricSpeakerSvg from '../assets/products/tech_fabric_speaker.svg';
import beautyBotanicalCleanserSvg from '../assets/products/beauty_botanical_cleanser.svg';
import beautySunscreenSpf50Svg from '../assets/products/beauty_sunscreen_spf50.svg';
import beautyVetiverPerfumeSvg from '../assets/products/beauty_vetiver_perfume.svg';
import hardwareCordlessDrillSvg from '../assets/products/hardware_cordless_drill.svg';
import hardwareLaserTapeSvg from '../assets/products/hardware_laser_tape.svg';
import hardwarePrecisionDriversSvg from '../assets/products/hardware_precision_drivers.svg';
import hardwareLedFlashlightSvg from '../assets/products/hardware_led_flashlight.svg';
import petsOrthopedicBedSvg from '../assets/products/pets_orthopedic_bed.svg';
import petsErgonomicHarnessSvg from '../assets/products/pets_ergonomic_harness.svg';
import petsCeramicFountainSvg from '../assets/products/pets_ceramic_fountain.svg';
import petsGroomingBrushSvg from '../assets/products/pets_grooming_brush.svg';
import toysWoodenTrainSvg from '../assets/products/toys_wooden_train.svg';
import toysBotanicMemorySvg from '../assets/products/toys_botanic_memory.svg';
import toys3dPuzzleSvg from '../assets/products/toys_3d_puzzle.svg';
import toysMiniKitchenSvg from '../assets/products/toys_mini_kitchen.svg';

export interface DepartmentDefinition {
  id: Exclude<DepartmentId, 'all'>;
  label: string;
  shortLabel: string;
}

export const DEPARTMENTS: DepartmentDefinition[] = [
  { id: 'tecnologia', label: 'Tecnología', shortLabel: 'Tecnología' },
  { id: 'moda-mujer', label: 'Moda Mujer', shortLabel: 'Moda Mujer' },
  { id: 'moda-hombre', label: 'Moda Hombre', shortLabel: 'Moda Hombre' },
  { id: 'belleza-salud', label: 'Belleza y Salud', shortLabel: 'Belleza y Salud' },
  { id: 'hogar', label: 'Hogar', shortLabel: 'Hogar' },
  { id: 'ferreteria', label: 'Ferretería', shortLabel: 'Ferretería' },
  { id: 'mascotas', label: 'Mascotas', shortLabel: 'Mascotas' },
  { id: 'juguetes', label: 'Juguetes', shortLabel: 'Juguetes' },
];

export const DELIVERY_LOCATIONS = [
  'Medellín',
  'Usaquén, Bogotá',
  'Envigado',
  'Cali',
  'Barranquilla',
] as const;

export const FREE_SHIPPING_THRESHOLD = 80000;
export const TIER_2_EXTRA_DISCOUNT_THRESHOLD = 160000;
export const TIER_3_MYSTERY_BOX_THRESHOLD = 250000;
export const STANDARD_SHIPPING_COST = 11900;

export function formatCOP(amount: number): string {
  const rounded = Math.round(amount);
  return `$${rounded.toLocaleString('es-CO')}`;
}

export const QUICK_SEARCH_SUGGESTIONS = [
  'Audífonos inalámbricos',
  'Reloj inteligente',
  'Organizadores',
  'Espresso',
  'Gafas acetato',
  'Tenis',
];

export const TICKER_MESSAGES = [
  'Envío Gratis nacional en compras mayores a $80.000 COP',
  'Cupón activo WECOM30 · 30% de descuento adicional hoy',
  'Pago Contraentrega disponible en más de 1.100 municipios',
  'Ofertas Relámpago WECOM · Hasta 70% de descuento directo de taller',
];

export const COUPONS: Record<string, CouponDefinition> = {
  WECOM30: {
    code: 'WECOM30',
    discountPercent: 30,
    freeShipping: false,
    minOrder: 60000,
    description: '30% de descuento extra en compras desde $60.000',
  },
  WECOM20: {
    code: 'WECOM20',
    discountPercent: 20,
    freeShipping: false,
    minOrder: 0,
    description: '20% de descuento relámpago sin monto mínimo',
  },
  SCRATCH10: {
    code: 'SCRATCH10',
    discountPercent: 10,
    freeShipping: false,
    minOrder: 0,
    description: '10% extra desbloqueado en Raspa y Gana',
  },
  SCRATCH15: {
    code: 'SCRATCH15',
    discountPercent: 15,
    freeShipping: false,
    minOrder: 40000,
    description: '15% extra desbloqueado en Raspa y Gana (mín. $40.000)',
  },
  RACHA15: {
    code: 'RACHA15',
    discountPercent: 15,
    freeShipping: false,
    minOrder: 0,
    description: '15% extra por completar 3 días de Racha Diaria',
  },
  RACHA30: {
    code: 'RACHA30',
    discountPercent: 30,
    freeShipping: false,
    minOrder: 60000,
    description: '30% extra por completar 7 días de Racha Diaria',
  },
  FLASH25: {
    code: 'FLASH25',
    discountPercent: 25,
    freeShipping: false,
    minOrder: 0,
    description: '25% extra atrapado en el Minijuego Flash 5s',
  },
  MYSTERY35: {
    code: 'MYSTERY35',
    discountPercent: 35,
    freeShipping: false,
    minOrder: 80000,
    description: '35% VIP revelado en la Caja Misteriosa',
  },
  WECOM25: {
    code: 'WECOM25',
    discountPercent: 25,
    freeShipping: false,
    minOrder: 0,
    description: '25% de descuento extra directo en tienda',
  },
  WECOM35: {
    code: 'WECOM35',
    discountPercent: 35,
    freeShipping: false,
    minOrder: 50000,
    description: '35% de descuento extra (mín. $50.000)',
  },
  WECOM40: {
    code: 'WECOM40',
    discountPercent: 40,
    freeShipping: false,
    minOrder: 80000,
    description: '40% de descuento VIP (mín. $80.000)',
  },
  SET12: {
    code: 'SET12',
    discountPercent: 12,
    freeShipping: false,
    minOrder: 0,
    description: '12% de descuento editorial por Armar Set (2–3 categorías)',
  },

  ENVIOGRATIS: {
    code: 'ENVIOGRATIS',
    discountPercent: 0,
    freeShipping: true,
    minOrder: 0,
    description: 'Envío nacional sin costo a cualquier ciudad',
  },
};

export const SOCIAL_PROOF_EVENTS = [
  {
    id: 'sp-1',
    buyer: 'Mateo',
    city: 'Medellín',
    productId: 'tech-studio-anc',
    categoryId: 'tech-core' as const,
    productName: 'Audífonos Studio ANC Pro',
    discount: 68,
    timeAgo: 'hace 2 min',
  },
  {
    id: 'sp-2',
    buyer: 'Valentina',
    city: 'Bogotá',
    productId: 'moda-blazer-pizarra',
    categoryId: 'moda-atelier' as const,
    productName: 'Blazer Cruzado Pizarra',
    discount: 60,
    timeAgo: 'hace 4 min',
  },
  {
    id: 'sp-3',
    buyer: 'Sebastián',
    city: 'Cali',
    productId: 'living-organizadores-bandeja',
    categoryId: 'living-objects' as const,
    productName: 'Organizadores Modulares × 4',
    discount: 70,
    timeAgo: 'hace 6 min',
  },
  {
    id: 'sp-4',
    buyer: 'Laura',
    city: 'Barranquilla',
    productId: 'optics-solis-carey',
    categoryId: 'optics-film' as const,
    productName: 'Gafas Solis Acetato Carey',
    discount: 64,
    timeAgo: 'hace 9 min',
  },
  {
    id: 'sp-5',
    buyer: 'Andrés',
    city: 'Bucaramanga',
    productId: 'tech-chrono-watch',
    categoryId: 'tech-core' as const,
    productName: 'WECOM Chrono Watch',
    discount: 65,
    timeAgo: 'hace 11 min',
  },
];

const IMG = {
  smartphone: smartphoneImg,
  headphones: headphonesImg,
  watch: watchImg,
  blazer: blazerImg,
  linenShirt: linenShirtImg,
  espresso: espressoImg,
  ceramicSet: ceramicSetImg,
  sneaker: sneakerImg,
  sunglasses: sunglassesImg,
  crossbody: crossbodyImg,
  duffel: duffelImg,
  botanic: botanicImg,
  perfumeSauvage: perfumeSauvageImg,
  perfumeBloom: perfumeBloomImg,
  petFeeder: petFeederImg,
  woodBlocks: woodBlocksImg,
  torqueTools: torqueToolsImg,
  deskOrganizer: deskOrganizerImg,
  bomberJacket: bomberJacketImg,
  midiDress: midiDressImg,
  mensWallet: mensWalletImg,
  womensTote: womensToteImg,
  tableLamp: tableLampImg,
  serumBottle: serumBottleImg,
  teeHeavy: teeHeavySvg,
  kettleGooseneck: kettleGooseneckSvg,
  coffeeScale: coffeeScaleSvg,
  travertineCoasters: travertineCoastersSvg,
  urbanRunner: urbanRunnerSvg,
  shoeCareKit: shoeCareKitSvg,
  blueblockGlasses: blueblockGlassesSvg,
  foldingEyewearCase: foldingEyewearCaseSvg,
  rfidCardholder: rfidCardholderSvg,
  brassMister: brassMisterSvg,
  carbonShears: carbonShearsSvg,
  acquaCitrus: acquaCitrusSvg,
  womensIvoryBlazer: womensIvoryBlazerSvg,
  linenShirtWhite: linenShirtWhiteSvg,
  slimChinoPants: slimChinoPantsSvg,
  heavyweightHoodie: heavyweightHoodieSvg,
  whiteCourtSneakers: whiteCourtSneakersSvg,
  womensStraightJeans: womensStraightJeansSvg,
  womensSatinBlouse: womensSatinBlouseSvg,
  womensKnitSet: womensKnitSetSvg,
  womensLeatherBoots: womensLeatherBootsSvg,
  mensChronoWatch: mensChronoWatchSvg,
  mensReversibleBelt: mensReversibleBeltSvg,
  mensUrbanBackpack: mensUrbanBackpackSvg,
  mensStructuredCap: mensStructuredCapSvg,
  womensGoldNecklace: womensGoldNecklaceSvg,
  womensGoldHoops: womensGoldHoopsSvg,
  womensCateyeGlasses: womensCateyeGlassesSvg,
  womensSlimWatch: womensSlimWatchSvg,
  womensSilkScarf: womensSilkScarfSvg,
  homeCottonBedding: homeCottonBeddingSvg,
  homeFrenchPress: homeFrenchPressSvg,
  homeCeramicDinnerware: homeCeramicDinnerwareSvg,
  homeWaffleThrow: homeWaffleThrowSvg,
  homeReedDiffuser: homeReedDiffuserSvg,
  techMechanicalKeyboard: techMechanicalKeyboardSvg,
  techVerticalMouse: techVerticalMouseSvg,
  techPowerbank20k: techPowerbank20kSvg,
  techFabricSpeaker: techFabricSpeakerSvg,
  beautyBotanicalCleanser: beautyBotanicalCleanserSvg,
  beautySunscreenSpf50: beautySunscreenSpf50Svg,
  beautyVetiverPerfume: beautyVetiverPerfumeSvg,
  hardwareCordlessDrill: hardwareCordlessDrillSvg,
  hardwareLaserTape: hardwareLaserTapeSvg,
  hardwarePrecisionDrivers: hardwarePrecisionDriversSvg,
  hardwareLedFlashlight: hardwareLedFlashlightSvg,
  petsOrthopedicBed: petsOrthopedicBedSvg,
  petsErgonomicHarness: petsErgonomicHarnessSvg,
  petsCeramicFountain: petsCeramicFountainSvg,
  petsGroomingBrush: petsGroomingBrushSvg,
  toysWoodenTrain: toysWoodenTrainSvg,
  toysBotanicMemory: toysBotanicMemorySvg,
  toys3dPuzzle: toys3dPuzzleSvg,
  toysMiniKitchen: toysMiniKitchenSvg,
};

export const CATEGORIES: CategoryDefinition[] = [
  {
    id: 'tech-core',
    number: '01',
    name: 'Tech Core',
    subtitle: 'Mobile, Audio & Wearables',
    bgColor: '#0F1D3A',
    accentColor: '#3B82F6',
    watermarkWord: 'TECHNOLOGY',
    maxDiscountPercent: 68,
    heroImage: IMG.headphones,
    page: 1,
  },
  {
    id: 'moda-atelier',
    number: '02',
    name: 'Moda Atelier',
    subtitle: 'Sastrería, Lino & Básicos',
    bgColor: '#9E1B32',
    accentColor: '#FB7185',
    watermarkWord: 'ATELIER',
    maxDiscountPercent: 62,
    heroImage: IMG.blazer,
    page: 1,
  },
  {
    id: 'electro-lab',
    number: '03',
    name: 'Electro Lab',
    subtitle: 'Barista, Cocina & Diseño',
    bgColor: '#C84B28',
    accentColor: '#FDBA74',
    watermarkWord: 'ELECTRO',
    maxDiscountPercent: 65,
    heroImage: IMG.espresso,
    page: 1,
  },
  {
    id: 'living-objects',
    number: '04',
    name: 'Living Objects',
    subtitle: 'Cerámica, Mesa & Organizadores',
    bgColor: '#1E3528',
    accentColor: '#86EFAC',
    watermarkWord: 'LIVING',
    maxDiscountPercent: 70,
    heroImage: IMG.ceramicSet,
    page: 1,
  },
  {
    id: 'footwear-studio',
    number: '05',
    name: 'Footwear Studio',
    subtitle: 'Tenis Urbanos & Piel',
    bgColor: '#2C1E30',
    accentColor: '#D8B4FE',
    watermarkWord: 'FOOTWEAR',
    maxDiscountPercent: 58,
    heroImage: IMG.sneaker,
    page: 2,
  },
  {
    id: 'optics-film',
    number: '06',
    name: 'Optics & Film',
    subtitle: 'Acetato Italiano & Filtros',
    bgColor: '#163038',
    accentColor: '#67E8F9',
    watermarkWord: 'OPTICS',
    maxDiscountPercent: 64,
    heroImage: IMG.sunglasses,
    page: 2,
  },
  {
    id: 'carry-travel',
    number: '07',
    name: 'Carry & Travel',
    subtitle: 'Equipaje, Cuero & Ruta',
    bgColor: '#5C4028',
    accentColor: '#FCD34D',
    watermarkWord: 'TRAVEL',
    maxDiscountPercent: 60,
    heroImage: IMG.duffel,
    page: 2,
  },
  {
    id: 'botanic-lab',
    number: '08',
    name: 'Botanic Lab',
    subtitle: 'Plantas, Macetas & Ritual',
    bgColor: '#283324',
    accentColor: '#BEF264',
    watermarkWord: 'BOTANIC',
    maxDiscountPercent: 66,
    heroImage: IMG.botanic,
    page: 2,
  },
];

const RAW_PRODUCTS: Product[] = [
  // 01 TECH CORE
  {
    id: 'tech-iphone-x1',
    code: '01.1',
    categoryId: 'tech-core',
    name: 'WECOM Titan Phone X1 5G',
    shortLabel: 'Titan X1',
    price: 1249900,
    originalPrice: 2499900,
    discountPercent: 50,
    rating: 4.9,
    reviewCount: 214,
    soldCount: 612,
    viewsCount: 4820,
    image: IMG.smartphone,
    imageAlt: 'Smartphone Titan X1 con marco de titanio cepillado sobre piedra travertino',
    description:
      'Chasis unibody de titanio grado aeroespacial, pantalla OLED 120Hz antirreflejo y triple óptica estabilizada para captura editorial nocturna.',
    specs: [
      'Pantalla LTPO OLED 6.4" · 120Hz',
      'Carga rápida 65W USB-C · Batería 4800 mAh',
      'Garantía directa 12 meses en Colombia',
    ],
    isFlashDeal: true,
    isTopSeller: true,
    variants: [
      { id: 'v-128', label: '128GB · Titanio', colorHex: '#64748B', stock: 5 },
      { id: 'v-256', label: '256GB · Obsidiana', colorHex: '#0F172A', stock: 3, priceDelta: 120000 },
      { id: 'v-512', label: '512GB · Ultra', colorHex: '#334155', stock: 2, priceDelta: 240000 },
    ],
    lightingPreset: 'studio',
    hotspots: [
      {
        id: 'hs-x1-chassis',
        label: 'Chasis Titanio Gr. 5',
        detail: 'Marco unibody mecanizado CNC con acabado micro-granallado mate.',
        position: '0.18m 0.12m 0.05m',
        xPct: 32,
        yPct: 36,
      },
      {
        id: 'hs-x1-optics',
        label: 'Triple Óptica Estabilizada',
        detail: 'Sensor principal de 50MP f/1.6 con cristal de zafiro antirreflejo.',
        position: '-0.12m 0.24m 0.06m',
        xPct: 62,
        yPct: 28,
      },
      {
        id: 'hs-x1-battery',
        label: 'Batería 4800 mAh · 65W',
        detail: 'Carga rápida USB-C del 0% al 70% en 22 minutos.',
        position: '0m -0.2m 0.04m',
        xPct: 48,
        yPct: 74,
      },
    ],
  },
  {
    id: 'tech-studio-anc',
    code: '01.2',
    categoryId: 'tech-core',
    name: 'Audífonos Inalámbricos Studio ANC Pro',
    shortLabel: 'Studio ANC',
    price: 129900,
    originalPrice: 399900,
    discountPercent: 68,
    rating: 4.9,
    reviewCount: 388,
    soldCount: 1490,
    viewsCount: 7340,
    image: IMG.headphones,
    imageAlt: 'Audífonos inalámbricos azul marino mate con cancelación activa de ruido',
    description:
      'Cancelación activa híbrida de -42dB, almohadillas en espuma viscoelástica y 52 horas de reproducción continua con carga rápida de 10 minutos.',
    specs: [
      'Bluetooth 5.3 multipunto con audio LDAC',
      'Autonomía de 52h + cable USB-C incluido',
      'Micrófonos duales con reducción de viento',
    ],
    isFlashDeal: true,
    isTopSeller: true,
    variants: [
      { id: 'v-azul', label: 'Azul Medianoche', colorHex: '#1E3A8A', stock: 7 },
      { id: 'v-carbon', label: 'Negro Mate', colorHex: '#18181B', stock: 4 },
      { id: 'v-arena', label: 'Arena Studio', colorHex: '#D6D3D1', stock: 3 },
    ],
    lightingPreset: 'studio',
    hotspots: [
      {
        id: 'hs-anc-driver',
        label: 'Driver Dinámico 40mm',
        detail: 'Diafragma de berilio calibrado para graves limpios y voces nítidas.',
        position: '-0.15m 0.02m 0.08m',
        xPct: 28,
        yPct: 58,
      },
      {
        id: 'hs-anc-headband',
        label: 'Diadema Acero & Cuero',
        detail: 'Arco flexible con memoria anatómica y cero presión craneal.',
        position: '0m 0.28m 0.02m',
        xPct: 50,
        yPct: 20,
      },
      {
        id: 'hs-anc-battery',
        label: 'Autonomía 52h + USB-C',
        detail: '10 min de carga rápida entregan hasta 6 horas de escucha.',
        position: '0.16m -0.08m 0.06m',
        xPct: 72,
        yPct: 62,
      },
      {
        id: 'hs-anc-mics',
        label: 'Cancelación Híbrida -42dB',
        detail: 'Matriz de 4 micrófonos con aislamiento adaptativo de viento.',
        position: '0.12m 0.05m 0.09m',
        xPct: 68,
        yPct: 44,
      },
    ],
  },
  {
    id: 'tech-chrono-watch',
    code: '01.3',
    categoryId: 'tech-core',
    name: 'WECOM Chrono Watch Inteligente',
    shortLabel: 'Chrono Watch',
    price: 149900,
    originalPrice: 429900,
    discountPercent: 65,
    rating: 4.9,
    reviewCount: 276,
    soldCount: 980,
    viewsCount: 6590,
    image: IMG.watch,
    imageAlt: 'Reloj inteligente minimalista de acero cepillado con esfera negra y correa en piel',
    description:
      'Caja delgada en acero inoxidable 316L con sensor biométrico oculto, notificaciones discretas y cristal zafiro resistente a rayones.',
    specs: [
      'Caja 41mm / 45mm · Resistencia al agua 5 ATM',
      'Autonomía de hasta 14 días por carga magnética',
      'Correa intercambiable en cuero y silicona incluida',
    ],
    isFlashDeal: true,
    isTopSeller: true,
    variants: [
      { id: 'v-41', label: '41mm', colorHex: '#111827', stock: 4 },
      { id: 'v-45', label: '45mm', colorHex: '#334155', stock: 6 },
      { id: 'v-ultra', label: 'Ultra', colorHex: '#64748B', stock: 2, priceDelta: 30000 },
    ],
    lightingPreset: 'studio',
    hotspots: [
      {
        id: 'hs-watch-sapphire',
        label: 'Cristal Zafiro Curvo',
        detail: 'Dureza Mohs 9 con recubrimiento oleofóbico antirreflejo.',
        position: '0m 0.05m 0.08m',
        xPct: 50,
        yPct: 42,
      },
      {
        id: 'hs-watch-steel',
        label: 'Acero Inoxidable 316L',
        detail: 'Bisel cepillado de 9.2mm de perfil con resistencia 5 ATM.',
        position: '0.16m 0.02m 0.02m',
        xPct: 68,
        yPct: 48,
      },
      {
        id: 'hs-watch-strap',
        label: 'Correa Quick-Release',
        detail: 'Piel curtida vegetal con pasadores sin herramientas de 20mm.',
        position: '0m -0.22m 0.03m',
        xPct: 48,
        yPct: 76,
      },
    ],
  },

  // 02 MODA ATELIER
  {
    id: 'moda-blazer-pizarra',
    code: '02.1',
    categoryId: 'moda-atelier',
    name: 'Blazer Cruzado Sastre Pizarra',
    shortLabel: 'Blazer Pizarra',
    price: 179900,
    originalPrice: 449900,
    discountPercent: 60,
    rating: 4.9,
    reviewCount: 164,
    soldCount: 490,
    viewsCount: 5120,
    image: IMG.blazer,
    imageAlt: 'Blazer cruzado gris pizarra de corte editorial en arquitectura minimalista',
    description:
      'Patrón estructurado de caída fluida en mezcla de lana merino ligera y forro transpirable para jornadas de oficina o noche.',
    specs: [
      'Paño italiano liviano 280g · Forro viscosa',
      'Doble botonadura mate y bolsillo interno',
      'Confección nacional en lotes numerados',
    ],
    isFlashDeal: true,
    isTopSeller: true,
    variants: [
      { id: 'v-s', label: 'Talla S', colorHex: '#4B5563', stock: 4 },
      { id: 'v-m', label: 'Talla M', colorHex: '#4B5563', stock: 6 },
      { id: 'v-l', label: 'Talla L', colorHex: '#4B5563', stock: 3 },
    ],
  },
  {
    id: 'moda-sobrecamisa-lino',
    code: '02.2',
    categoryId: 'moda-atelier',
    name: 'Sobrecamisa Lino Orgánico Arena',
    shortLabel: 'Lino Arena',
    price: 89900,
    originalPrice: 239900,
    discountPercent: 62,
    rating: 4.8,
    reviewCount: 205,
    soldCount: 740,
    viewsCount: 4180,
    image: IMG.linenShirt,
    imageAlt: 'Sobrecamisa en lino orgánico color arena colgada sobre pared minimalista',
    description:
      'Tejido natural prelavado de textura orgánica con botones de tagua colombiana y doble bolsillo frontal funcional.',
    specs: [
      '70% Lino europeo lavado · 30% Algodón orgánico',
      'Botones tallados en tagua natural',
      'Lavado enzimático cero encogimiento',
    ],
    isFlashDeal: true,
    isTopSeller: false,
    variants: [
      { id: 'v-s', label: 'Talla S', colorHex: '#D6CBB8', stock: 5 },
      { id: 'v-m', label: 'Talla M', colorHex: '#D6CBB8', stock: 8 },
      { id: 'v-l', label: 'Talla L', colorHex: '#D6CBB8', stock: 4 },
    ],
  },
  {
    id: 'moda-cuello-merino',
    code: '02.3',
    categoryId: 'moda-atelier',
    name: 'Camiseta Peso Pesado 300g Atelier',
    shortLabel: 'Tee 300g',
    price: 45900,
    originalPrice: 119900,
    discountPercent: 62,
    rating: 4.9,
    reviewCount: 412,
    soldCount: 1620,
    viewsCount: 5490,
    image: IMG.teeHeavy,
    imageAlt: 'Camiseta básica estructural en algodón pima 300g color blanco hueso sobre fondo de estudio',
    description:
      'Básico estructural de alto gramaje con cuello acanalado reforzado que mantiene su forma lavado tras lavado.',
    specs: [
      'Algodón peinado peruano 300 g/m²',
      'Corte boxy relajado unisex',
      'Costuras reforzadas en hombros',
    ],
    isFlashDeal: false,
    isTopSeller: true,
    variants: [
      { id: 'v-s', label: 'Arena · S', colorHex: '#E7E5E4', stock: 9 },
      { id: 'v-m', label: 'Arena · M', colorHex: '#E7E5E4', stock: 6 },
      { id: 'v-negro', label: 'Obsidiana · L', colorHex: '#1C1917', stock: 4 },
    ],
  },

  // 03 ELECTRO LAB
  {
    id: 'electro-espresso-compact',
    code: '03.1',
    categoryId: 'electro-lab',
    name: 'Cafetera Espresso Barista Terracota 20 Bar',
    shortLabel: 'Espresso 20B',
    price: 389900,
    originalPrice: 999900,
    discountPercent: 61,
    rating: 4.9,
    reviewCount: 189,
    soldCount: 530,
    viewsCount: 6210,
    image: IMG.espresso,
    imageAlt: 'Máquina espresso compacta color terracota con acabados en acero cepillado',
    description:
      'Bomba italiana de 20 bares con manómetro analógico frontal, portafiltro profesional de 58mm y lanza vaporizadora articulada.',
    specs: [
      'Presión estable 20 Bar · Calentamiento Thermoblock 35s',
      'Tanque removible de 1.5L · Voltaje 110V Colombia',
      'Incluye tamper pesado y jarra de acero',
    ],
    isFlashDeal: true,
    isTopSeller: true,
    variants: [
      { id: 'v-terracota', label: 'Terracota Mate', colorHex: '#C84B28', stock: 4 },
      { id: 'v-acero', label: 'Acero Cepillado', colorHex: '#94A3B8', stock: 3 },
      { id: 'v-negro', label: 'Carbón Mate', colorHex: '#27272A', stock: 2 },
    ],
    lightingPreset: 'warm',
    hotspots: [
      {
        id: 'hs-esp-pump',
        label: 'Bomba 20 Bar PID',
        detail: 'Estabilidad térmica en 35s con manómetro analógico de extracción.',
        position: '0m 0.12m 0.08m',
        xPct: 48,
        yPct: 35,
      },
      {
        id: 'hs-esp-portafilter',
        label: 'Portafiltro 58mm Acero',
        detail: 'Grupo comercial pesado compatible con canastas de doble shot.',
        position: '0m -0.05m 0.14m',
        xPct: 45,
        yPct: 58,
      },
      {
        id: 'hs-esp-wand',
        label: 'Lanza Vapor Articulada',
        detail: 'Microespuma sedosa para latte art con purga instantánea.',
        position: '0.18m 0m 0.06m',
        xPct: 70,
        yPct: 50,
      },
    ],
  },
  {
    id: 'electro-kettle-gooseneck',
    code: '03.2',
    categoryId: 'electro-lab',
    name: 'Hervidor Cuello de Cisne Control PID',
    shortLabel: 'Kettle PID',
    price: 119900,
    originalPrice: 329900,
    discountPercent: 64,
    rating: 4.8,
    reviewCount: 142,
    soldCount: 440,
    viewsCount: 3890,
    image: IMG.kettleGooseneck,
    imageAlt: 'Hervidor cuello de cisne negro mate con control de temperatura PID',
    description:
      'Control grado a grado entre 40°C y 100°C para extracciones exactas de café especial o té, con cronómetro integrado en la base.',
    specs: [
      'Capacidad 900 ml · Acero inoxidable 304',
      'Modo Hold de temperatura por 60 minutos',
      'Vertido lento de precisión sin goteo',
    ],
    isFlashDeal: true,
    isTopSeller: false,
    variants: [
      { id: 'v-negro', label: 'Negro Mate 900ml', colorHex: '#18181B', stock: 6 },
      { id: 'v-terracota', label: 'Terracota 900ml', colorHex: '#C84B28', stock: 3 },
    ],
  },
  {
    id: 'electro-bascula-cafe',
    code: '03.3',
    categoryId: 'electro-lab',
    name: 'Báscula Digital Barista USB-C 0.1g',
    shortLabel: 'Báscula 0.1g',
    price: 44900,
    originalPrice: 129900,
    discountPercent: 65,
    rating: 4.9,
    reviewCount: 315,
    soldCount: 1120,
    viewsCount: 4410,
    image: IMG.coffeeScale,
    imageAlt: 'Báscula digital barista negra con cronómetro y lectura 0.1g USB-C',
    description:
      'Lectura instantánea con precisión de 0.1 gramos, temporizador automático al detectar el primer goteo y batería recargable USB-C.',
    specs: [
      'Rango 0.3g a 2000g · Pantalla LED oculta',
      'Pad de silicona térmico removible',
      'Autonomía de 25 horas por carga',
    ],
    isFlashDeal: true,
    isTopSeller: true,
    variants: [
      { id: 'v-std', label: 'Edición Compacta', colorHex: '#1C1917', stock: 11 },
      { id: 'v-pro', label: 'Edición Pro Flow', colorHex: '#C84B28', stock: 5 },
    ],
  },

  // 04 LIVING OBJECTS
  {
    id: 'living-set-v60',
    code: '04.1',
    categoryId: 'living-objects',
    name: 'Set Café Filtrado V60 Cerámica Gres',
    shortLabel: 'Set V60 Gres',
    price: 69900,
    originalPrice: 189900,
    discountPercent: 63,
    rating: 5.0,
    reviewCount: 231,
    soldCount: 840,
    viewsCount: 5180,
    image: IMG.ceramicSet,
    imageAlt: 'Cono vertedor y dos tazas en cerámica gres carbón sobre piedra travertino',
    description:
      'Torneado y horneado a 1.240°C en Boyacá para mantener la estabilidad térmica durante toda la extracción.',
    specs: [
      'Incluye cono V60 estriado + 2 tazas de 180ml',
      'Esmalte mineral mate resistente a manchas',
      'Apto para lavavajillas y microondas',
    ],
    isFlashDeal: true,
    isTopSeller: true,
    variants: [
      { id: 'v-carbon', label: 'Carbón Mate (3 pzas)', colorHex: '#27272A', stock: 8 },
      { id: 'v-musgo', label: 'Verde Bosque (3 pzas)', colorHex: '#1E3528', stock: 4 },
      { id: 'v-arena', label: 'Piedra Caliza (3 pzas)', colorHex: '#D6D3D1', stock: 5 },
    ],
  },
  {
    id: 'living-organizadores-bandeja',
    code: '04.2',
    categoryId: 'living-objects',
    name: 'Organizadores Modulares de Escritorio × 4',
    shortLabel: 'Organizadores ×4',
    price: 38900,
    originalPrice: 129900,
    discountPercent: 70,
    rating: 4.8,
    reviewCount: 418,
    soldCount: 1930,
    viewsCount: 5950,
    image: IMG.deskOrganizer,
    imageAlt: 'Sistema modular de cuatro bandejas y porta-lápices en piedra mate gris pizarra sobre escritorio',
    description:
      'Sistema apilable de cuatro módulos acoplables con base en corcho natural y recubrimiento interno suave para ordenar llaves, reloj, teléfono y escritorio.',
    specs: [
      'Set de 4 módulos acoplables antideslizantes',
      'Interior recubierto en fieltro protector',
      'Material compuesto piedra-resina mate',
    ],
    isFlashDeal: true,
    isTopSeller: true,
    variants: [
      { id: 'v-grafito', label: 'Grafito Mate', colorHex: '#3F3F46', stock: 12 },
      { id: 'v-crema', label: 'Crema Travertino', colorHex: '#E7E5E4', stock: 7 },
    ],
  },
  {
    id: 'living-posavasos-piedra',
    code: '04.3',
    categoryId: 'living-objects',
    name: 'Set Posavasos Travertino Natural × 4',
    shortLabel: 'Posavasos ×4',
    price: 24900,
    originalPrice: 79900,
    discountPercent: 69,
    rating: 4.9,
    reviewCount: 289,
    soldCount: 1380,
    viewsCount: 3720,
    image: IMG.travertineCoasters,
    imageAlt: 'Set de cuatro posavasos apilados en piedra travertino natural con veta mineral',
    description:
      'Cortados directamente de piedra travertino porosa que absorbe la condensación de bebidas frías y protege maderas finas.',
    specs: [
      '4 piezas de 10cm × 10cm × 1cm',
      'Base inferior de corcho de 2mm',
      'Cada pieza posee veta mineral única',
    ],
    isFlashDeal: true,
    isTopSeller: false,
    variants: [
      { id: 'v-cuadrado', label: 'Cuadrado 10×10cm', colorHex: '#D6CBB8', stock: 14 },
      { id: 'v-redondo', label: 'Circular Ø 10cm', colorHex: '#C2B59B', stock: 9 },
    ],
  },

  // 05 FOOTWEAR STUDIO
  {
    id: 'footwear-court-plum',
    code: '05.1',
    categoryId: 'footwear-studio',
    name: 'Tenis Bajos Court en Gamuza & Cuero',
    shortLabel: 'Court Gamuza',
    price: 169900,
    originalPrice: 399900,
    discountPercent: 58,
    rating: 4.9,
    reviewCount: 173,
    soldCount: 620,
    viewsCount: 4910,
    image: IMG.sneaker,
    imageAlt: 'Tenis minimalistas en gamuza ciruela oscuro y suela crema sobre bloque travertino',
    description:
      'Silueta limpia montada sobre suela cupsole cosida en caucho natural, forro interior en piel transpirable y plantilla anatómica.',
    specs: [
      'Capellada en gamuza hidrofugada y cuero plena flor',
      'Suela Margom cosida de alta abrasión',
      'Incluye segundo par de cordones encerados',
    ],
    isFlashDeal: true,
    isTopSeller: true,
    variants: [
      { id: 'v-39', label: 'Talla 39', colorHex: '#2C1E30', stock: 4 },
      { id: 'v-41', label: 'Talla 41', colorHex: '#2C1E30', stock: 5 },
      { id: 'v-42', label: 'Talla 42', colorHex: '#2C1E30', stock: 3 },
    ],
    lightingPreset: 'warm',
    hotspots: [
      {
        id: 'hs-court-suede',
        label: 'Gamuza Hidrofugada',
        detail: 'Tratamiento repelente a salpicaduras con textura aterciopelada.',
        position: '-0.1m 0.08m 0.06m',
        xPct: 36,
        yPct: 46,
      },
      {
        id: 'hs-court-sole',
        label: 'Suela Margom Cosida',
        detail: 'Cupsole en caucho natural con costura lateral 360° de alta duración.',
        position: '0.05m -0.15m 0.06m',
        xPct: 56,
        yPct: 72,
      },
      {
        id: 'hs-court-insole',
        label: 'Plantilla Anatómica Piel',
        detail: 'Espuma EVA de alta densidad forrada en cuero vacuno transpirable.',
        position: '0.12m 0.12m 0.03m',
        xPct: 68,
        yPct: 38,
      },
    ],
  },
  {
    id: 'footwear-runner-monolith',
    code: '05.2',
    categoryId: 'footwear-studio',
    name: 'Tenis Urban Runner Vibram Edition',
    shortLabel: 'Runner Urban',
    price: 189900,
    originalPrice: 439900,
    discountPercent: 57,
    rating: 4.8,
    reviewCount: 118,
    soldCount: 370,
    viewsCount: 3420,
    image: IMG.urbanRunner,
    imageAlt: 'Tenis Urban Runner Vibram en malla respirable ciruela y suela crema',
    description:
      'Entresuela EVA de doble densidad ultraligera pensada para caminar más de 10.000 pasos diarios con máximo retorno de energía.',
    specs: [
      'Peso ultra ligero: 295g por pie',
      'Plantilla de carbón activado anti-olores',
      'Malla técnica ripstop + refuerzos en gamuza',
    ],
    isFlashDeal: false,
    isTopSeller: false,
    variants: [
      { id: 'v-40', label: 'Talla 40', colorHex: '#3B2D40', stock: 6 },
      { id: 'v-41', label: 'Talla 41', colorHex: '#3B2D40', stock: 4 },
      { id: 'v-43', label: 'Talla 43', colorHex: '#3B2D40', stock: 2 },
    ],
    lightingPreset: 'studio',
    hotspots: [
      {
        id: 'hs-run-ripstop',
        label: 'Malla Ripstop Respirable',
        detail: 'Tejido técnico antidesgarro con ventilación direccional.',
        position: '-0.08m 0.1m 0.05m',
        xPct: 34,
        yPct: 44,
      },
      {
        id: 'hs-run-eva',
        label: 'Entresuela EVA Dual',
        detail: 'Absorción de impacto progresiva con solo 295g por pie.',
        position: '0m -0.14m 0.06m',
        xPct: 52,
        yPct: 70,
      },
      {
        id: 'hs-run-carbon',
        label: 'Plantilla Carbón Activado',
        detail: 'Control térmico y anti-humedad para jornadas de +10.000 pasos.',
        position: '0.14m 0.1m 0.04m',
        xPct: 68,
        yPct: 40,
      },
    ],
  },
  {
    id: 'footwear-kit-limpieza',
    code: '05.3',
    categoryId: 'footwear-studio',
    name: 'Kit Cuidado & Cepillo Cerda Caballo',
    shortLabel: 'Kit Cuidado',
    price: 34900,
    originalPrice: 89900,
    discountPercent: 61,
    rating: 4.9,
    reviewCount: 256,
    soldCount: 910,
    viewsCount: 2980,
    image: IMG.shoeCareKit,
    imageAlt: 'Kit de cuidado profesional para calzado con espuma neutra y cepillo de haya',
    description:
      'Solución espumosa biodegradable, borrador para gamuza y cepillo ergonómico de haya con cerdas suaves naturales.',
    specs: [
      'Rinde hasta 60 limpiezas completas',
      'Seguro para gamuza, nobuck, lona y cuero',
      'Paño microfibra y bolsa de viaje incluidos',
    ],
    isFlashDeal: true,
    isTopSeller: false,
    variants: [
      { id: 'v-kit', label: 'Kit Completo 4 pzas', colorHex: '#2C1E30', stock: 15 },
    ],
    lightingPreset: 'warm',
    hotspots: [
      {
        id: 'hs-kit-brush',
        label: 'Cerda Natural de Haya',
        detail: 'Suavidad calibrada para levantar pelo de gamuza sin rayar.',
        position: '-0.1m 0.05m 0.04m',
        xPct: 38,
        yPct: 48,
      },
      {
        id: 'hs-kit-foam',
        label: 'Espuma Biodegradable',
        detail: 'Fórmula libre de solventes con rendimiento para 60 limpiezas.',
        position: '0.1m -0.05m 0.04m',
        xPct: 62,
        yPct: 58,
      },
      {
        id: 'hs-kit-eraser',
        label: 'Borrador Seco Nobuck',
        detail: 'Remueve marcas superficiales de goma y polvo al instante.',
        position: '0m 0.14m 0.04m',
        xPct: 52,
        yPct: 30,
      },
    ],
  },

  // 06 OPTICS & FILM
  {
    id: 'optics-solis-carey',
    code: '06.1',
    categoryId: 'optics-film',
    name: 'Gafas Solis Acetato Italiano Carey',
    shortLabel: 'Solis Carey',
    price: 79900,
    originalPrice: 219900,
    discountPercent: 64,
    rating: 4.9,
    reviewCount: 312,
    soldCount: 1180,
    viewsCount: 5760,
    image: IMG.sunglasses,
    imageAlt: 'Gafas de sol en acetato italiano carey sobre piedra travertino',
    description:
      'Montura tallada en acetato Mazzucchelli con núcleo metálico visible en las varillas y lentes polarizados CR-39 UV400.',
    specs: [
      'Filtro polarizado categoría 3 · 100% UV400',
      'Bisagras alemanas de 5 barriles reforzados',
      'Estuche rígido plegable incluido',
    ],
    isFlashDeal: true,
    isTopSeller: true,
    variants: [
      { id: 'v-ambar', label: 'Carey Ámbar', colorHex: '#8C4F20', stock: 7 },
      { id: 'v-petroleo', label: 'Carey Oscuro', colorHex: '#163038', stock: 4 },
      { id: 'v-negro', label: 'Negro Brillante', colorHex: '#18181B', stock: 5 },
    ],
    lightingPreset: 'warm',
    hotspots: [
      {
        id: 'hs-solis-acetate',
        label: 'Acetato Mazzucchelli',
        detail: 'Celulosa italiana tallada a mano con pulido de 72 horas.',
        position: '-0.12m 0.08m 0.05m',
        xPct: 30,
        yPct: 40,
      },
      {
        id: 'hs-solis-lens',
        label: 'Lente CR-39 UV400',
        detail: 'Polarizado categoría 3 con filtro anti-deslumbramiento.',
        position: '0.02m 0.02m 0.08m',
        xPct: 52,
        yPct: 46,
      },
      {
        id: 'hs-solis-hinge',
        label: 'Bisagra Alemana 5 Barriles',
        detail: 'Núcleo metálico visible en varilla para ajuste firme duradero.',
        position: '0.18m 0.04m 0.02m',
        xPct: 74,
        yPct: 44,
      },
    ],
  },
  {
    id: 'optics-blueblock-studio',
    code: '06.2',
    categoryId: 'optics-film',
    name: 'Lentes Filtro Luz Azul Pantalla Studio',
    shortLabel: 'BlueBlock',
    price: 49900,
    originalPrice: 139900,
    discountPercent: 64,
    rating: 4.8,
    reviewCount: 194,
    soldCount: 870,
    viewsCount: 4120,
    image: IMG.blueblockGlasses,
    imageAlt: 'Lentes transparentes con filtro de luz azul y montura carey ligera',
    description:
      'Reduce la fatiga visual frente a monitores y celulares filtrando el 45% de la luz azul de alta energía sin tintado amarillo excesivo.',
    specs: [
      'Tratamiento antirreflejo oleofóbico dual',
      'Peso pluma de 19 gramos · Apto para fórmula',
      'Incluye líquido limpiador y paño',
    ],
    isFlashDeal: true,
    isTopSeller: false,
    variants: [
      { id: 'v-carey', label: 'Carey Cristal', colorHex: '#9A6324', stock: 9 },
      { id: 'v-negro', label: 'Mate Negro', colorHex: '#1F2937', stock: 6 },
    ],
    lightingPreset: 'studio',
    hotspots: [
      {
        id: 'hs-blue-filter',
        label: 'Filtro 45% Luz Azul',
        detail: 'Bloquea espectros 400–440nm preservando fidelidad cromática.',
        position: '0m 0.02m 0.07m',
        xPct: 44,
        yPct: 48,
      },
      {
        id: 'hs-blue-weight',
        label: 'Peso Pluma 19g',
        detail: 'Puente anatómico equilibrado apto para lentes formulados.',
        position: '0.12m 0.06m 0.04m',
        xPct: 62,
        yPct: 38,
      },
      {
        id: 'hs-blue-ar',
        label: 'Antirreflejo Oleofóbico',
        detail: 'Doble capa hidrofóbica que repele huellas y destellos LED.',
        position: '-0.14m 0m 0.04m',
        xPct: 30,
        yPct: 54,
      },
    ],
  },
  {
    id: 'optics-estuche-rigido',
    code: '06.3',
    categoryId: 'optics-film',
    name: 'Estuche Arquitectónico Plegable Piel',
    shortLabel: 'Estuche Piel',
    price: 22900,
    originalPrice: 69900,
    discountPercent: 67,
    rating: 4.9,
    reviewCount: 165,
    soldCount: 720,
    viewsCount: 2450,
    image: IMG.foldingEyewearCase,
    imageAlt: 'Estuche arquitectónico triangular plegable en piel negra con cierre magnético',
    description:
      'Estructura triangular rígida que protege cualquier montura dentro de morrales o bolsos y se pliega plana cuando no está en uso.',
    specs: [
      'Cierre magnético oculto de alta sujeción',
      'Forro interior aterciopelado antirrayas',
      'Grosor plegado de solo 1.2 cm',
    ],
    isFlashDeal: true,
    isTopSeller: false,
    variants: [
      { id: 'v-negro', label: 'Negro Obsidiana', colorHex: '#18181B', stock: 12 },
      { id: 'v-cafe', label: 'Café Tostado', colorHex: '#5C4028', stock: 8 },
    ],
    lightingPreset: 'warm',
    hotspots: [
      {
        id: 'hs-case-mag',
        label: 'Cierre Magnético Oculto',
        detail: 'Imanes de neodimio sellados en cuero para cierre automático.',
        position: '0m 0.08m 0.05m',
        xPct: 50,
        yPct: 36,
      },
      {
        id: 'hs-case-fold',
        label: 'Plegado 1.2 cm',
        detail: 'Bisagras estructurales que pasan de prisma rígido a perfil plano.',
        position: '-0.12m -0.05m 0.04m',
        xPct: 32,
        yPct: 60,
      },
      {
        id: 'hs-case-lining',
        label: 'Interior Micro-Gamuza',
        detail: 'Forro suave libre de costuras expuestas para proteger cristales.',
        position: '0.14m -0.02m 0.04m',
        xPct: 68,
        yPct: 55,
      },
    ],
  },

  // 07 CARRY & TRAVEL
  {
    id: 'carry-duffel-weekender',
    code: '07.1',
    categoryId: 'carry-travel',
    name: 'Maleta Weekender Lona Encerada & Cuero',
    shortLabel: 'Weekender 40L',
    price: 229900,
    originalPrice: 549900,
    discountPercent: 58,
    rating: 5.0,
    reviewCount: 148,
    soldCount: 410,
    viewsCount: 4670,
    image: IMG.duffel,
    imageAlt: 'Maleta de fin de semana en lona encerada café y correas de cuero silla',
    description:
      'Tamaño aprobado como equipaje de cabina aéreo con compartimento independiente para calzado y bolsillo acolchado para portátil de 16".',
    specs: [
      'Capacidad 40 Litros · Lona 18oz repelente al agua',
      'Asas y correa en cuero vaqueta curtido vegetal',
      'Cremalleras metálicas YKK de doble deslizador',
    ],
    isFlashDeal: true,
    isTopSeller: true,
    variants: [
      { id: 'v-espresso', label: 'Café Espresso 40L', colorHex: '#5C4028', stock: 4 },
      { id: 'v-oliva', label: 'Oliva Oscuro 40L', colorHex: '#283324', stock: 3 },
    ],
  },
  {
    id: 'carry-bandolera-bruma',
    code: '07.2',
    categoryId: 'carry-travel',
    name: 'Bandolera Bruma Cuero Plena Flor',
    shortLabel: 'Bandolera Bruma',
    price: 139900,
    originalPrice: 349900,
    discountPercent: 60,
    rating: 4.9,
    reviewCount: 287,
    soldCount: 950,
    viewsCount: 5310,
    image: IMG.crossbody,
    imageAlt: 'Bandolera estructurada negra en cuero plena flor con broche metálico',
    description:
      'Diseño limpio de líneas rectas confeccionado en cuero vacuno colombiano con broche cepillado y tres divisiones internas.',
    specs: [
      'Cuero 100% plena flor · Dimensiones 23×16×7.5cm',
      'Herrajes macizos en acero cepillado',
      'Correa regulable desmontable',
    ],
    isFlashDeal: true,
    isTopSeller: true,
    variants: [
      { id: 'v-negro', label: 'Negro Obsidiana', colorHex: '#18181B', stock: 5 },
      { id: 'v-cafe', label: 'Café Tostado', colorHex: '#5C4028', stock: 4 },
    ],
  },
  {
    id: 'carry-tarjetero-mag',
    code: '07.3',
    categoryId: 'carry-travel',
    name: 'Tarjetero Slim RFID en Cuero Italiano',
    shortLabel: 'Tarjetero RFID',
    price: 39900,
    originalPrice: 99900,
    discountPercent: 60,
    rating: 4.9,
    reviewCount: 391,
    soldCount: 1540,
    viewsCount: 3890,
    image: IMG.rfidCardholder,
    imageAlt: 'Tarjetero slim en cuero italiano negro con costura fina y protección RFID',
    description:
      'Almacena hasta 8 tarjetas y billetes doblados con escudo interno anti-clonación RFID en apenas 6 mm de grosor.',
    specs: [
      'Bloqueo certificado RFID / NFC 13.56 MHz',
      'Bordes sellados y pintados a mano',
      'Bolsillo central de acceso rápido con tirador',
    ],
    isFlashDeal: true,
    isTopSeller: false,
    variants: [
      { id: 'v-negro', label: 'Negro', colorHex: '#18181B', stock: 10 },
      { id: 'v-tabaco', label: 'Tabaco', colorHex: '#78350F', stock: 7 },
    ],
  },

  // 08 BOTANIC LAB
  {
    id: 'botanic-bonsai-set',
    code: '08.1',
    categoryId: 'botanic-lab',
    name: 'Maceta Gres Orgánica + Pulverizador Latón',
    shortLabel: 'Maceta & Latón',
    price: 89900,
    originalPrice: 259900,
    discountPercent: 65,
    rating: 5.0,
    reviewCount: 162,
    soldCount: 510,
    viewsCount: 4480,
    image: IMG.botanic,
    imageAlt: 'Maceta baja en cerámica gres verde oliva con pulverizador de latón mate',
    description:
      'Pieza escultórica hecha a mano con orificio de drenaje, plato oculto y pulverizador de bruma fina en latón cepillado de 300ml.',
    specs: [
      'Cerámica gres esmaltada a mano (22cm diámetro)',
      'Pulverizador en latón sólido anti-óxido',
      'Ideal para bonsáis, ficus o suculentas',
    ],
    isFlashDeal: true,
    isTopSeller: true,
    variants: [
      { id: 'v-oliva', label: 'Set Oliva + Latón', colorHex: '#283324', stock: 5 },
      { id: 'v-musgo', label: 'Solo Maceta Ø 22cm', colorHex: '#3F4F39', stock: 8, priceDelta: -25000 },
    ],
  },
  {
    id: 'botanic-mister-laton',
    code: '08.2',
    categoryId: 'botanic-lab',
    name: 'Pulverizador Bruma Fina Latón Cepillado',
    shortLabel: 'Mister Latón',
    price: 36900,
    originalPrice: 99900,
    discountPercent: 63,
    rating: 4.9,
    reviewCount: 224,
    soldCount: 890,
    viewsCount: 3110,
    image: IMG.brassMister,
    imageAlt: 'Pulverizador de bruma fina en latón cepillado macizo de 300 ml',
    description:
      'Boquilla presurizada que genera una micro-bruma constante ideal para hojas tropicales, helechos y orquídeas de interior.',
    specs: [
      'Capacidad 300ml · Altura 15cm',
      'Gatillo ergonómico de latón macizo',
      'Acabado satinado que desarrolla pátina natural',
    ],
    isFlashDeal: true,
    isTopSeller: false,
    variants: [
      { id: 'v-laton', label: 'Latón Satinado', colorHex: '#A16207', stock: 12 },
      { id: 'v-negro', label: 'Bronce Oscuro', colorHex: '#27272A', stock: 6 },
    ],
  },
  {
    id: 'botanic-tijera-poda',
    code: '08.3',
    categoryId: 'botanic-lab',
    name: 'Tijera Japonesa de Poda Acero Al Carbono',
    shortLabel: 'Tijera Poda',
    price: 42900,
    originalPrice: 119900,
    discountPercent: 64,
    rating: 4.9,
    reviewCount: 141,
    soldCount: 460,
    viewsCount: 2740,
    image: IMG.carbonShears,
    imageAlt: 'Tijera japonesa de poda con hojas forjadas en acero al carbono SK-5',
    description:
      'Hojas forjadas en acero al carbono SK-5 para cortes limpios sin machacar tallos delicados ni ramas de bonsái.',
    specs: [
      'Longitud total 180mm · Acero SK-5 templado',
      'Incluye funda protectora en cuero',
      'Corte preciso hasta ramas de 8mm',
    ],
    isFlashDeal: false,
    isTopSeller: false,
    variants: [
      { id: 'v-180', label: '180mm Clásica', colorHex: '#1C1917', stock: 9 },
    ],
  },

  // 09 BELLEZA Y SALUD · PERFUMES
  {
    id: 'belleza-dior-sauvage',
    code: '09.1',
    categoryId: 'botanic-lab',
    department: 'belleza-salud',
    brand: 'Dior',
    isBestBrand: true,
    officialStoreId: 'botanic-house',
    name: 'Perfume Hombre Dior Sauvage EDP',
    shortLabel: 'Dior Sauvage EDP',
    price: 389900,
    originalPrice: 549900,
    discountPercent: 29,
    rating: 4.6,
    reviewCount: 139,
    soldCount: 845,
    viewsCount: 9120,
    image: IMG.perfumeSauvage,
    imageAlt: 'Perfume Hombre Dior Sauvage Eau de Parfum en frasco arquitectónico oscuro sobre pedestal de piedra',
    description:
      'Composición intensa de bergamota de Calabria, pimienta Sichuan y ámbar amaderado con fijación prolongada de hasta 10 horas en piel.',
    specs: [
      'Concentración Eau de parfum (EDP) importada',
      'Familia olfativa Amaderado Aromático',
      'Atomizador presurizado de bruma fina',
    ],
    gender: 'Hombre',
    volumeSize: '100 ML',
    concentrationType: 'Eau de parfum (EDP)',
    olfactiveFamily: 'Amaderado',
    olfactiveNotes: ['Bergamota', 'Pimienta', 'Ámbar'],
    sanitaryRegistry: 'NSOC83481-18CO',
    ingredientsOrMaterials:
      'Alcohol Denat., Parfum (Fragrance), Aqua, Limonene, Linalool, Citronellol, Coumarin, Ambroxan.',
    careInstructions:
      'Conservar en lugar fresco lejos de luz solar directa. Aplicar a 15 cm en puntos de pulso sin frotar.',
    usageHistory:
      'Inspirado en paisajes abiertos bajo cielo crepuscular; equilibra salida cítrica vibrante de bergamota con especiado limpio de pimienta y fondo mineral de ámbar.',
    personalUseRestriction: true,
    deliveryOptions: {
      arrivesTomorrow: true,
      pickupToday: true,
      homeDelivery: true,
      inStoreStock: true,
      cities: ['Medellín', 'Usaquén, Bogotá', 'Envigado', 'Cali'],
    },
    reviewBreakdown: {
      five: 98,
      four: 29,
      three: 7,
      two: 3,
      one: 2,
      highlights: ['Duración en piel', 'Aroma', 'Presentación'],
    },
    isFlashDeal: true,
    isTopSeller: true,
    variants: [
      { id: 'v-60ml', label: '60 ML', colorHex: '#0F1D3A', stock: 8, priceDelta: -90000 },
      { id: 'v-100ml', label: '100 ML', colorHex: '#1A1816', stock: 12 },
      { id: 'v-200ml', label: '200 ML', colorHex: '#334155', stock: 5, priceDelta: 140000 },
    ],
  },
  {
    id: 'belleza-aqua-citrica',
    code: '09.2',
    categoryId: 'botanic-lab',
    department: 'belleza-salud',
    brand: 'Atelier Botanica',
    isBestBrand: true,
    officialStoreId: 'botanic-house',
    name: 'Perfume Unisex Acqua Citrus & Bergamota EDT',
    shortLabel: 'Acqua Citrus EDT',
    price: 169900,
    originalPrice: 279900,
    discountPercent: 39,
    rating: 4.8,
    reviewCount: 94,
    soldCount: 420,
    viewsCount: 3890,
    image: IMG.acquaCitrus,
    imageAlt: 'Fragancia fresca Acqua Citrus EDT en frasco de vidrio verde menta transparente',
    description:
      'Fragancia luminosa de uso diario con salida cítrica vibrante de bergamota italiana, corazón limpio de té blanco y fondo suave de ámbar gris.',
    specs: [
      'Concentración Eau de toilette (EDT) fresca',
      'Familia olfativa Cítrico Botánico',
      'Fórmula vegana libre de parabenos',
    ],
    gender: 'Unisex',
    volumeSize: '100 ML',
    concentrationType: 'Eau de toilette (EDT)',
    olfactiveFamily: 'Cítrico',
    olfactiveNotes: ['Bergamota', 'Ámbar'],
    sanitaryRegistry: 'NSOC79210-19CO',
    ingredientsOrMaterials:
      'Alcohol orgánico vegetal, esencia natural de bergamota italiana, extracto de té verde, ámbar botánico.',
    careInstructions:
      'Mantener envase cerrado entre 12°C y 25°C. Evitar contacto directo con los ojos.',
    usageHistory:
      'Diseñada para climas cálidos y jornadas urbanas; aporta frescura inmediata sin saturar en espacios cerrados.',
    personalUseRestriction: true,
    deliveryOptions: {
      arrivesTomorrow: true,
      pickupToday: true,
      homeDelivery: true,
      inStoreStock: true,
      cities: ['Medellín', 'Usaquén, Bogotá', 'Envigado', 'Barranquilla'],
    },
    reviewBreakdown: {
      five: 69,
      four: 18,
      three: 5,
      two: 1,
      one: 1,
      highlights: ['Frescura cítrica', 'Aroma', 'Presentación'],
    },
    isFlashDeal: false,
    isTopSeller: true,
    variants: [
      { id: 'v-60ml', label: '60 ML', colorHex: '#045743', stock: 9, priceDelta: -40000 },
      { id: 'v-100ml', label: '100 ML', colorHex: '#1E3528', stock: 7 },
    ],
  },
  {
    id: 'belleza-flora-oriental',
    code: '09.3',
    categoryId: 'botanic-lab',
    department: 'belleza-salud',
    brand: 'Maison Solis',
    isBestBrand: true,
    officialStoreId: 'botanic-house',
    name: 'Perfume Mujer Bloom Oriental EDP',
    shortLabel: 'Bloom Oriental',
    price: 249900,
    originalPrice: 389900,
    discountPercent: 36,
    rating: 4.9,
    reviewCount: 162,
    soldCount: 590,
    viewsCount: 5410,
    image: IMG.perfumeBloom,
    imageAlt: 'Perfume Mujer Bloom Oriental Eau de Parfum en frasco de cristal ámbar rosado sobre travertino',
    description:
      'Bouquet floral cálido con pimienta rosa, jazmín nocturno y estela aterciopelada de ámbar dorado.',
    specs: [
      'Concentración Eau de parfum (EDP) de alta estela',
      'Familia olfativa Floral Oriental',
      'Estuche rígido sellado con batch verificable',
    ],
    gender: 'Mujer',
    volumeSize: '60 ML',
    concentrationType: 'Eau de parfum (EDP)',
    olfactiveFamily: 'Floral',
    olfactiveNotes: ['Pimienta', 'Ámbar'],
    sanitaryRegistry: 'NSOC84122-21CO',
    ingredientsOrMaterials:
      'Alcohol Denat., Parfum, esencia de jazmín sambac, pimienta rosa, resina de ámbar.',
    careInstructions:
      'Almacenar en su caja original fuera del baño para preservar las notas florales.',
    usageHistory:
      'Equilibrio elegante entre pétalos blancos y especias cálidas pensado para transicionar de oficina a noche.',
    personalUseRestriction: true,
    deliveryOptions: {
      arrivesTomorrow: true,
      pickupToday: false,
      homeDelivery: true,
      inStoreStock: true,
      cities: ['Medellín', 'Usaquén, Bogotá', 'Cali'],
    },
    reviewBreakdown: {
      five: 132,
      four: 22,
      three: 5,
      two: 2,
      one: 1,
      highlights: ['Duración en piel', 'Aroma', 'Elegancia del frasco'],
    },
    isFlashDeal: true,
    isTopSeller: true,
    variants: [
      { id: 'v-60ml', label: '60 ML', colorHex: '#9E1B32', stock: 10 },
      { id: 'v-100ml', label: '100 ML', colorHex: '#C84B28', stock: 6, priceDelta: 70000 },
    ],
  },

  // 10 MODA MUJER
  {
    id: 'moda-mujer-tote-atelier',
    code: '10.1',
    categoryId: 'moda-atelier',
    department: 'moda-mujer',
    brand: 'Atelier Bogotá',
    isBestBrand: true,
    officialStoreId: 'atelier-bogota',
    name: 'Blazer Fluido Seda & Lino Mujer Marfil',
    shortLabel: 'Blazer Marfil',
    price: 194900,
    originalPrice: 369900,
    discountPercent: 47,
    rating: 4.8,
    reviewCount: 112,
    soldCount: 380,
    viewsCount: 4290,
    image: IMG.womensIvoryBlazer,
    imageAlt: 'Blazer fluido de sastrería femenina en mezcla de seda y lino marfil',
    description:
      'Corte sastre relajado con hombrera suave, solapa estrecha y forro respirable de viscosa natural.',
    specs: [
      'Mezcla 65% lino europeo · 35% seda fría',
      'Bolsillos con ribete limpio y botón nacarado',
      'Tallas S, M y L de calce fiel colombiano',
    ],
    gender: 'Mujer',
    ingredientsOrMaterials: 'Lino europeo 65%, viscosa de seda 35%, botones en nácar natural.',
    careInstructions: 'Lavar en seco o ciclo delicado frío en bolsa protectora. Planchar al vapor.',
    isFlashDeal: true,
    isTopSeller: true,
    variants: [
      { id: 'v-s', label: 'Talla S', colorHex: '#E7E5E4', stock: 5 },
      { id: 'v-m', label: 'Talla M', colorHex: '#D6D3D1', stock: 8 },
      { id: 'v-l', label: 'Talla L', colorHex: '#57534E', stock: 4 },
    ],
  },

  // 11 FERRETERÍA
  {
    id: 'ferreteria-llave-torque',
    code: '11.1',
    categoryId: 'electro-lab',
    department: 'ferreteria',
    brand: 'WECOM Pro Tools',
    isBestBrand: false,
    officialStoreId: 'studio-medellin',
    name: 'Set Torquímetro & Puntas Cromo Vanadio × 24',
    shortLabel: 'Torquímetro ×24',
    price: 119900,
    originalPrice: 229900,
    discountPercent: 48,
    rating: 4.7,
    reviewCount: 87,
    soldCount: 340,
    viewsCount: 2890,
    image: IMG.torqueTools,
    imageAlt: 'Ratchet reversible y set de 24 puntas en acero cromo vanadio dentro de estuche metálico organizador',
    description:
      'Ratchet reversible de 72 dientes con torque calibrado y 24 puntas magnéticas endurecidas para armado, bicicleta y taller.',
    specs: [
      'Acero Cromo Vanadio Cr-V tratado térmicamente',
      'Estuche compacto organizador con cierre metálico',
      'Garantía de taller 24 meses contra deformación',
    ],
    ingredientsOrMaterials: 'Aleación de acero Cromo Vanadio Cr-V y mango ergonómico antideslizante.',
    careInstructions: 'Limpiar con paño seco tras uso y aplicar aceite fino en el trinquete cada 6 meses.',
    isFlashDeal: false,
    isTopSeller: true,
    variants: [
      { id: 'v-std', label: 'Set 24 Piezas', colorHex: '#334155', stock: 14 },
      { id: 'v-pro', label: 'Set 42 Piezas Pro', colorHex: '#18181B', stock: 6, priceDelta: 45000 },
    ],
  },

  // 12 MASCOTAS
  {
    id: 'mascotas-comedero-ceramica',
    code: '12.1',
    categoryId: 'living-objects',
    department: 'mascotas',
    brand: 'Nórdica Pet',
    isBestBrand: true,
    officialStoreId: 'studio-medellin',
    name: 'Comedero Doble Cerámica Gres & Base Roble',
    shortLabel: 'Comedero Gres',
    price: 74900,
    originalPrice: 139900,
    discountPercent: 46,
    rating: 4.9,
    reviewCount: 153,
    soldCount: 620,
    viewsCount: 4120,
    image: IMG.petFeeder,
    imageAlt: 'Comedero doble elevado con tazones de cerámica blanca sobre soporte de madera roble natural',
    description:
      'Cuencos higiénicos de cerámica vitrificada libres de plomo sobre soporte elevado ergonómico que cuida la postura cervical de perros y gatos.',
    specs: [
      'Dos tazones desmontables de 450 ml c/u',
      'Base de roble sellada resistente a salpicaduras',
      'Topes antideslizantes de silicona médica',
    ],
    ingredientsOrMaterials: 'Cerámica gres esmaltada apta alimento, madera roble natural sellada.',
    careInstructions: 'Cuencos aptos para lavavajillas. Secar la base de madera con paño húmedo.',
    isFlashDeal: true,
    isTopSeller: true,
    variants: [
      { id: 'v-s', label: 'Talla S (Gatos / Mini)', colorHex: '#D6D3D1', stock: 10 },
      { id: 'v-m', label: 'Talla M (Perros)', colorHex: '#27272A', stock: 8, priceDelta: 15000 },
    ],
  },

  // 13 JUGUETES
  {
    id: 'juguetes-bloques-madera',
    code: '13.1',
    categoryId: 'living-objects',
    department: 'juguetes',
    brand: 'Kubo Estudio',
    isBestBrand: true,
    officialStoreId: 'studio-medellin',
    name: 'Set Bloques Arquitectónicos Madera Haya × 36',
    shortLabel: 'Bloques Haya ×36',
    price: 64900,
    originalPrice: 119900,
    discountPercent: 46,
    rating: 4.9,
    reviewCount: 104,
    soldCount: 510,
    viewsCount: 3650,
    image: IMG.woodBlocks,
    imageAlt: 'Set de 36 bloques arquitectónicos Montessori en madera natural de haya con bolsa de lona',
    description:
      'Bloques Montessori de cantos redondeados y pigmentos no tóxicos al agua diseñados para motricidad fina y juego constructivo.',
    specs: [
      '36 piezas geométricas en madera de haya certificada',
      'Incluye bolsa de lona gruesa para guardado rápido',
      'Recomendado desde 3 años · Normativa EN-71',
    ],
    ingredientsOrMaterials: 'Madera maciza de haya europea con sellante vegetal atóxico base agua.',
    careInstructions: 'Limpiar con paño ligeramente húmedo. No sumergir ni exponer a humedad extrema.',
    isFlashDeal: false,
    isTopSeller: true,
    variants: [
      { id: 'v-natural', label: 'Madera Natural', colorHex: '#D6CBB8', stock: 12 },
      { id: 'v-tierra', label: 'Tonos Tierra', colorHex: '#C84B28', stock: 9 },
    ],
  },

  // 14 EXPANSIÓN MODA HOMBRE (ROPA HOMBRE)
  {
    id: 'moda-hombre-bomber-oliva',
    code: '14.1',
    categoryId: 'moda-atelier',
    department: 'moda-hombre',
    segment: 'ropa-hombre',
    brand: 'Atelier Bogotá',
    isBestBrand: true,
    officialStoreId: 'atelier-bogota',
    name: 'Chaqueta Bomber Algodón Cepillado Pizarra',
    shortLabel: 'Bomber Pizarra',
    price: 219900,
    originalPrice: 369900,
    discountPercent: 41,
    rating: 4.9,
    reviewCount: 128,
    soldCount: 410,
    viewsCount: 4320,
    image: IMG.bomberJacket,
    imageAlt: 'Chaqueta bomber minimalista en algodón pizarra oscuro colgada sobre gancho de roble en estudio luminoso',
    description:
      'Chaqueta bomber de silueta limpia en sarga de algodón peinado hidrofugado con cremallera metálica bidireccional y cuello acanalado firme.',
    specs: [
      'Sarga 100% algodón peinado 320 g/m² repelente a llovizna',
      'Cremallera metálica YKK doble deslizador y bolsillo interno',
      'Puños y pretina en ribete elástico de alta recuperación',
    ],
    gender: 'Hombre',
    isFlashDeal: true,
    isTopSeller: true,
    variants: [
      { id: 'v-s', label: 'Talla S · Pizarra', colorHex: '#374151', stock: 5 },
      { id: 'v-m', label: 'Talla M · Pizarra', colorHex: '#374151', stock: 9 },
      { id: 'v-l', label: 'Talla L · Carbón', colorHex: '#18181B', stock: 6 },
    ],
  },
  {
    id: 'moda-hombre-camisa-lino-blanca',
    code: '14.2',
    categoryId: 'moda-atelier',
    department: 'moda-hombre',
    segment: 'ropa-hombre',
    brand: 'Atelier Bogotá',
    isBestBrand: true,
    officialStoreId: 'atelier-bogota',
    name: 'Camisa Lino Manga Larga Blanco Nube',
    shortLabel: 'Camisa Lino',
    price: 119900,
    originalPrice: 199900,
    discountPercent: 40,
    rating: 4.8,
    reviewCount: 96,
    soldCount: 520,
    viewsCount: 3610,
    image: IMG.linenShirtWhite,
    imageAlt: 'Camisa manga larga en lino orgánico blanco nube de corte regular',
    description:
      'Camisa fresca de lino europeo prelavado con cuello francés suave, botones de nácar natural y pinzas sutiles en espalda.',
    specs: [
      '100% Lino europeo transpirable de fibra larga',
      'Botones nacarados cosidos en cruz de alta firmeza',
      'Prelavado enzimático sin encogimiento',
    ],
    gender: 'Hombre',
    isFlashDeal: false,
    isTopSeller: true,
    variants: [
      { id: 'v-s', label: 'Talla S', colorHex: '#FAF9F6', stock: 7 },
      { id: 'v-m', label: 'Talla M', colorHex: '#FAF9F6', stock: 10 },
      { id: 'v-l', label: 'Talla L', colorHex: '#E7E5E4', stock: 6 },
    ],
  },
  {
    id: 'moda-hombre-pantalon-chino',
    code: '14.3',
    categoryId: 'moda-atelier',
    department: 'moda-hombre',
    segment: 'ropa-hombre',
    brand: 'Atelier Bogotá',
    isBestBrand: true,
    officialStoreId: 'atelier-bogota',
    name: 'Pantalón Chino Slim Fit Algodón Stretch Arena',
    shortLabel: 'Chino Slim Arena',
    price: 134900,
    originalPrice: 219900,
    discountPercent: 39,
    rating: 4.7,
    reviewCount: 142,
    soldCount: 680,
    viewsCount: 3940,
    image: IMG.slimChinoPants,
    imageAlt: 'Pantalón chino corte slim fit en gabardina stretch color arena',
    description:
      'Gabardina italiana con 2% elastano para movilidad total desde oficina hasta fin de semana, con pretina anatómica y bolsillos ocultos.',
    specs: [
      '98% Algodón peinado · 2% Elastano cómodo',
      'Corte slim entallado limpio sin ajustar en exceso',
      'Costuras francesas internas de alta resistencia',
    ],
    gender: 'Hombre',
    isFlashDeal: true,
    isTopSeller: true,
    variants: [
      { id: 'v-30', label: 'Talla 30 · Arena', colorHex: '#C3B299', stock: 8 },
      { id: 'v-32', label: 'Talla 32 · Arena', colorHex: '#C3B299', stock: 11 },
      { id: 'v-34', label: 'Talla 34 · Grafito', colorHex: '#3F3F46', stock: 5 },
    ],
  },
  {
    id: 'moda-hombre-hoodie-pesado',
    code: '14.4',
    categoryId: 'moda-atelier',
    department: 'moda-hombre',
    segment: 'ropa-hombre',
    brand: 'Studio Medellín',
    isBestBrand: false,
    officialStoreId: 'studio-medellin',
    name: 'Buzo Hoodie Algodón Pesado 420g Carbón',
    shortLabel: 'Hoodie 420g',
    price: 159900,
    originalPrice: 249900,
    discountPercent: 36,
    rating: 4.9,
    reviewCount: 184,
    soldCount: 790,
    viewsCount: 4760,
    image: IMG.heavyweightHoodie,
    imageAlt: 'Buzo hoodie oversize en algodón french terry pesado de 420 gramos color carbón',
    description:
      'French terry de alto gramaje con capucha doble forrada sin cordones colgantes, hombro caído moderno y bolsillo canguro reforzado.',
    specs: [
      'Algodón French Terry peinado 420 g/m²',
      'Capucha doble autoportante de estructura limpia',
      'Pre-encogido industrial cero motas',
    ],
    gender: 'Hombre',
    isFlashDeal: false,
    isTopSeller: true,
    variants: [
      { id: 'v-m', label: 'Talla M · Carbón', colorHex: '#27272A', stock: 9 },
      { id: 'v-l', label: 'Talla L · Carbón', colorHex: '#18181B', stock: 7 },
      { id: 'v-xl', label: 'Talla XL · Piedra', colorHex: '#78716C', stock: 4 },
    ],
  },
  {
    id: 'moda-hombre-tenis-lona',
    code: '14.5',
    categoryId: 'footwear-studio',
    department: 'moda-hombre',
    segment: 'ropa-hombre',
    brand: 'Studio Footwear',
    isBestBrand: false,
    officialStoreId: 'optics-lab-co',
    name: 'Tenis Casuales Cuero Blanco & Lona Orgánica',
    shortLabel: 'Tenis Blanco Lona',
    price: 179900,
    originalPrice: 299900,
    discountPercent: 40,
    rating: 4.8,
    reviewCount: 115,
    soldCount: 465,
    viewsCount: 3580,
    image: IMG.whiteCourtSneakers,
    imageAlt: 'Tenis casuales minimalistas en cuero blanco mate con detalle verde bosque',
    description:
      'Zapatilla urbana de perfil bajo que combina cuero blanco liso de fácil limpieza con talonera en contraste y plantilla viscoelástica.',
    specs: [
      'Cuero plena flor blanco + lona gruesa lateral',
      'Suela vulcanizada antideslizante color crema',
      'Plantilla removible respirable anti-fatiga',
    ],
    gender: 'Hombre',
    isFlashDeal: true,
    isTopSeller: false,
    variants: [
      { id: 'v-40', label: 'Talla 40', colorHex: '#FAF9F6', stock: 6 },
      { id: 'v-41', label: 'Talla 41', colorHex: '#FAF9F6', stock: 8 },
      { id: 'v-42', label: 'Talla 42', colorHex: '#045743', stock: 5 },
    ],
  },

  // 15 EXPANSIÓN MODA MUJER (ROPA MUJER)
  {
    id: 'moda-mujer-vestido-lino',
    code: '15.1',
    categoryId: 'moda-atelier',
    department: 'moda-mujer',
    segment: 'ropa-mujer',
    brand: 'Atelier Bogotá',
    isBestBrand: true,
    officialStoreId: 'atelier-bogota',
    name: 'Vestido Midi Lino Orgánico Cintura Anudada Marfil',
    shortLabel: 'Vestido Midi Lino',
    price: 189900,
    originalPrice: 319900,
    discountPercent: 41,
    rating: 4.9,
    reviewCount: 154,
    soldCount: 510,
    viewsCount: 5190,
    image: IMG.midiDress,
    imageAlt: 'Vestido midi femenino en lino orgánico marfil con lazo en cintura sobre gancho minimalista',
    description:
      'Corte evasé midi con escote en V favorecedor, lazo ajustable en cintura y bolsillos laterales ocultos en lino fresco de caída impecable.',
    specs: [
      '100% Lino europeo certificado OEKO-TEX',
      'Forro interior liviano en algodón batista',
      'Bolsillos laterales invisibles funcionales',
    ],
    gender: 'Mujer',
    isFlashDeal: true,
    isTopSeller: true,
    variants: [
      { id: 'v-s', label: 'Talla S · Marfil', colorHex: '#E7E2D8', stock: 7 },
      { id: 'v-m', label: 'Talla M · Marfil', colorHex: '#E7E2D8', stock: 9 },
      { id: 'v-l', label: 'Talla L · Arena', colorHex: '#D6CBB8', stock: 4 },
    ],
  },
  {
    id: 'moda-mujer-jean-recto',
    code: '15.2',
    categoryId: 'moda-atelier',
    department: 'moda-mujer',
    segment: 'ropa-mujer',
    brand: 'Atelier Bogotá',
    isBestBrand: true,
    officialStoreId: 'atelier-bogota',
    name: 'Jean Tiro Alto Corte Recto Índigo Clásico',
    shortLabel: 'Jean Recto Alto',
    price: 149900,
    originalPrice: 239900,
    discountPercent: 38,
    rating: 4.8,
    reviewCount: 176,
    soldCount: 840,
    viewsCount: 4880,
    image: IMG.womensStraightJeans,
    imageAlt: 'Jean femenino de tiro alto y bota recta en denim índigo clásico',
    description:
      'Denim rígido con toque sutil de confort que estiliza la cintura sin ceder en rodillas; lavado limpio atemporal sin desgastes agresivos.',
    specs: [
      'Denim colombiano 12.5 oz · 99% Algodón 1% Elastano',
      'Tiro alto anatómico con pinza posterior moldeadora',
      'Herrajes en bronce cepillado libre de níquel',
    ],
    gender: 'Mujer',
    isFlashDeal: false,
    isTopSeller: true,
    variants: [
      { id: 'v-6', label: 'Talla 6 · Índigo', colorHex: '#2D486C', stock: 8 },
      { id: 'v-8', label: 'Talla 8 · Índigo', colorHex: '#2D486C', stock: 10 },
      { id: 'v-10', label: 'Talla 10 · Oscuro', colorHex: '#1E3452', stock: 6 },
    ],
  },
  {
    id: 'moda-mujer-blusa-satinada',
    code: '15.3',
    categoryId: 'moda-atelier',
    department: 'moda-mujer',
    segment: 'ropa-mujer',
    brand: 'Maison Solis',
    isBestBrand: true,
    officialStoreId: 'atelier-bogota',
    name: 'Blusa Satinada Cuello Fluido Champán',
    shortLabel: 'Blusa Satinada',
    price: 109900,
    originalPrice: 184900,
    discountPercent: 41,
    rating: 4.8,
    reviewCount: 89,
    soldCount: 390,
    viewsCount: 3140,
    image: IMG.womensSatinBlouse,
    imageAlt: 'Blusa satinada elegante color champán de caída suave y puño abotonado',
    description:
      'Satín mate sedoso que evita transparencias y caídas estáticas; ideal para combinar con blazer sastre, pantalón recto o falda midi.',
    specs: [
      'Satín de viscosa modal de tacto seda fría',
      'Puños estrechos con botón perlado oculto',
      'Resistente a arrugas en maleta de viaje',
    ],
    gender: 'Mujer',
    isFlashDeal: true,
    isTopSeller: false,
    variants: [
      { id: 'v-s', label: 'Talla S · Champán', colorHex: '#EDE0CE', stock: 6 },
      { id: 'v-m', label: 'Talla M · Champán', colorHex: '#EDE0CE', stock: 8 },
      { id: 'v-l', label: 'Talla L · Perla', colorHex: '#F5F5F2', stock: 5 },
    ],
  },
  {
    id: 'moda-mujer-conjunto-tejido',
    code: '15.4',
    categoryId: 'moda-atelier',
    department: 'moda-mujer',
    segment: 'ropa-mujer',
    brand: 'Studio Medellín',
    isBestBrand: false,
    officialStoreId: 'studio-medellin',
    name: 'Conjunto Tejido Ribbed Minimalista Arena',
    shortLabel: 'Conjunto Ribbed',
    price: 169900,
    originalPrice: 279900,
    discountPercent: 39,
    rating: 4.7,
    reviewCount: 74,
    soldCount: 310,
    viewsCount: 2870,
    image: IMG.womensKnitSet,
    imageAlt: 'Conjunto femenino de dos piezas en punto acanalado color arena',
    description:
      'Set coordinado de top sin mangas y pantalón fluido de tiro alto en punto fino acanalado transpirable para viaje, estudio o descanso elegante.',
    specs: [
      'Punto acanalado modal + algodón peinado suave',
      'Pretina elástica ancha que no marca ni enrolla',
      'Incluye top y pantalón largo en empaque textil',
    ],
    gender: 'Mujer',
    isFlashDeal: false,
    isTopSeller: false,
    variants: [
      { id: 'v-s', label: 'Talla S · Arena', colorHex: '#D6CBB8', stock: 5 },
      { id: 'v-m', label: 'Talla M · Arena', colorHex: '#D6CBB8', stock: 7 },
      { id: 'v-l', label: 'Talla L · Carbón', colorHex: '#292524', stock: 4 },
    ],
  },
  {
    id: 'moda-mujer-botines-cuero',
    code: '15.5',
    categoryId: 'footwear-studio',
    department: 'moda-mujer',
    segment: 'ropa-mujer',
    brand: 'Studio Footwear',
    isBestBrand: true,
    officialStoreId: 'optics-lab-co',
    name: 'Botines Tacón Bloque Cuero Coñac Mujer',
    shortLabel: 'Botines Cuero',
    price: 229900,
    originalPrice: 389900,
    discountPercent: 41,
    rating: 4.9,
    reviewCount: 132,
    soldCount: 440,
    viewsCount: 4050,
    image: IMG.womensLeatherBoots,
    imageAlt: 'Botines chelsea femeninos en cuero vacuno coñac con tacón bloque cómodo',
    description:
      'Botín Chelsea artesanal en cuero vacuno plena flor con elásticos laterales ocultos y tacón bloque estable de 5.5 cm para caminar todo el día.',
    specs: [
      '100% Cuero colombiano curtido suave + forro en badana',
      'Tacón bloque estable 5.5 cm con suela antideslizante',
      'Plantilla acolchada de soporte en metatarso',
    ],
    gender: 'Mujer',
    isFlashDeal: true,
    isTopSeller: true,
    variants: [
      { id: 'v-36', label: 'Talla 36 · Coñac', colorHex: '#8A4B24', stock: 5 },
      { id: 'v-37', label: 'Talla 37 · Coñac', colorHex: '#8A4B24', stock: 7 },
      { id: 'v-38', label: 'Talla 38 · Negro', colorHex: '#1C1917', stock: 6 },
    ],
  },

  // 16 EXPANSIÓN ACCESORIOS HOMBRE
  {
    id: 'acc-hombre-billetera-cuero',
    code: '16.1',
    categoryId: 'carry-travel',
    department: 'moda-hombre',
    segment: 'accesorios-hombre',
    brand: 'Atelier Bogotá',
    isBestBrand: true,
    officialStoreId: 'atelier-bogota',
    name: 'Billetera Bifold Cuero Plena Flor Coñac RFID',
    shortLabel: 'Billetera Coñac',
    price: 94900,
    originalPrice: 169900,
    discountPercent: 44,
    rating: 4.9,
    reviewCount: 214,
    soldCount: 920,
    viewsCount: 4930,
    image: IMG.mensWallet,
    imageAlt: 'Billetera bifold abierta en cuero plena flor coñac con costuras limpias sobre travertino',
    description:
      'Billetera clásica delgada confeccionada en cuero vacuno plena flor con 6 ranuras para tarjetas, compartimento de billetes y escudo RFID integrado.',
    specs: [
      'Cuero plena flor seleccionado con costura encerada',
      'Protección RFID 13.56 MHz en todo el cuerpo',
      'Monedero plano con broche de latón envejecido',
    ],
    gender: 'Hombre',
    isFlashDeal: true,
    isTopSeller: true,
    variants: [
      { id: 'v-conac', label: 'Coñac Natural', colorHex: '#9A4E22', stock: 12 },
      { id: 'v-negro', label: 'Negro Mate', colorHex: '#18181B', stock: 9 },
      { id: 'v-cafe', label: 'Café Espresso', colorHex: '#4A2C18', stock: 7 },
    ],
  },
  {
    id: 'acc-hombre-reloj-cronografo',
    code: '16.2',
    categoryId: 'optics-film',
    department: 'moda-hombre',
    segment: 'accesorios-hombre',
    brand: 'Optics Lab',
    isBestBrand: true,
    officialStoreId: 'optics-lab-co',
    name: 'Reloj Cronógrafo Minimalista Acero & Piel 42mm',
    shortLabel: 'Cronógrafo 42mm',
    price: 269900,
    originalPrice: 449900,
    discountPercent: 40,
    rating: 4.9,
    reviewCount: 168,
    soldCount: 540,
    viewsCount: 4510,
    image: IMG.mensChronoWatch,
    imageAlt: 'Reloj cronógrafo masculino en acero inoxidable con esfera negra y correa de cuero café',
    description:
      'Movimiento de cuarzo japonés Miyota de alta precisión con tres subesferas funcionales, cristal mineral endurecido y correa en cuero italiano.',
    specs: [
      'Caja 42mm en acero 316L · Resistencia 5 ATM',
      'Calibre cronógrafo japonés con fecha discreta',
      'Manecillas luminiscentes Super-LumiNova',
    ],
    gender: 'Hombre',
    isFlashDeal: true,
    isTopSeller: true,
    variants: [
      { id: 'v-cafe', label: 'Esfera Negra · Piel Café', colorHex: '#4A2F1D', stock: 6 },
      { id: 'v-negro', label: 'Esfera Negra · Piel Negra', colorHex: '#14171C', stock: 5 },
    ],
  },
  {
    id: 'acc-hombre-cinturon-reversible',
    code: '16.3',
    categoryId: 'carry-travel',
    department: 'moda-hombre',
    segment: 'accesorios-hombre',
    brand: 'Atelier Bogotá',
    isBestBrand: true,
    officialStoreId: 'atelier-bogota',
    name: 'Cinturón Reversible Cuero Negro / Café Hebilla Satinada',
    shortLabel: 'Cinturón Doble Faz',
    price: 79900,
    originalPrice: 139900,
    discountPercent: 43,
    rating: 4.8,
    reviewCount: 147,
    soldCount: 730,
    viewsCount: 3180,
    image: IMG.mensReversibleBelt,
    imageAlt: 'Cinturón reversible en cuero negro y café con hebilla metálica giratoria satinada',
    description:
      'Dos cinturones en una sola pieza: hebilla giratoria de acero cepillado con mecanismo limpio para alternar entre cara negra formal y café casual.',
    specs: [
      'Ancho 35mm compatible con pantalón sastre y jean',
      'Cuero vacuno doble cara sin laminados plásticos',
      'Ajustable fácilmente a medida exacta',
    ],
    gender: 'Hombre',
    isFlashDeal: false,
    isTopSeller: true,
    variants: [
      { id: 'v-32', label: 'Talla 32 (95cm)', colorHex: '#1C1917', stock: 10 },
      { id: 'v-34', label: 'Talla 34 (100cm)', colorHex: '#5C3A21', stock: 9 },
      { id: 'v-36', label: 'Talla 36 (105cm)', colorHex: '#1C1917', stock: 6 },
    ],
  },
  {
    id: 'acc-hombre-morral-antirrobo',
    code: '16.4',
    categoryId: 'carry-travel',
    department: 'moda-hombre',
    segment: 'accesorios-hombre',
    brand: 'Atelier Bogotá',
    isBestBrand: true,
    officialStoreId: 'atelier-bogota',
    name: 'Morral Urbano Antirrobo Lona Impermeable & Cuero',
    shortLabel: 'Morral Urbano 22L',
    price: 199900,
    originalPrice: 329900,
    discountPercent: 39,
    rating: 4.8,
    reviewCount: 193,
    soldCount: 615,
    viewsCount: 4290,
    image: IMG.mensUrbanBackpack,
    imageAlt: 'Morral urbano minimalista negro antirrobo con detalles en cuero y compartimento laptop',
    description:
      'Espaldar ergonómico con bolsillo oculto de seguridad, compartimento acolchado para portátil de hasta 16" y lona balística repelente a lluvia.',
    specs: [
      'Capacidad 22L · Portátil 16" + banda para maleta',
      'Cremalleras selladas ocultas y puerto pasacables',
      'Correas acolchadas de malla respirable',
    ],
    gender: 'Hombre',
    isFlashDeal: true,
    isTopSeller: true,
    variants: [
      { id: 'v-carbon', label: 'Carbón Mate', colorHex: '#27272A', stock: 8 },
      { id: 'v-oliva', label: 'Verde Oliva', colorHex: '#283324', stock: 5 },
    ],
  },
  {
    id: 'acc-hombre-gorra-estructurada',
    code: '16.5',
    categoryId: 'moda-atelier',
    department: 'moda-hombre',
    segment: 'accesorios-hombre',
    brand: 'Studio Medellín',
    isBestBrand: false,
    officialStoreId: 'studio-medellin',
    name: 'Gorra Estructurada Algodón Twill Carbón 6 Paneles',
    shortLabel: 'Gorra Twill',
    price: 54900,
    originalPrice: 89900,
    discountPercent: 39,
    rating: 4.7,
    reviewCount: 108,
    soldCount: 640,
    viewsCount: 2540,
    image: IMG.mensStructuredCap,
    imageAlt: 'Gorra minimalista estructurada de 6 paneles en algodón twill color carbón',
    description:
      'Corona frontal semicurva en sarga gruesa de algodón peinado sin logos llamativos, con banda antisudor respirable y hebilla metálica posterior.',
    specs: [
      'Sarga 100% algodón cepillado de 6 paneles',
      'Visera precurvada con núcleo flexible memory',
      'Cierre trasero metálico oculto ajustable',
    ],
    gender: 'Hombre',
    isFlashDeal: false,
    isTopSeller: false,
    variants: [
      { id: 'v-carbon', label: 'Carbón Mate', colorHex: '#1C1917', stock: 14 },
      { id: 'v-arena', label: 'Arena Piedra', colorHex: '#C3B299', stock: 9 },
    ],
  },

  // 17 EXPANSIÓN ACCESORIOS MUJER
  {
    id: 'acc-mujer-bolso-tote',
    code: '17.1',
    categoryId: 'carry-travel',
    department: 'moda-mujer',
    segment: 'accesorios-mujer',
    brand: 'Atelier Bogotá',
    isBestBrand: true,
    officialStoreId: 'atelier-bogota',
    name: 'Bolso Tote Estructurado Cuero Crema Hebillas Doradas',
    shortLabel: 'Tote Estructurado',
    price: 239900,
    originalPrice: 399900,
    discountPercent: 40,
    rating: 4.9,
    reviewCount: 174,
    soldCount: 520,
    viewsCount: 5640,
    image: IMG.womensTote,
    imageAlt: 'Bolso tote estructurado en cuero texturizado crema con hebillas doradas sobre pedestal travertino',
    description:
      'Silueta arquitectónica autoportante en cuero graneado resistente a rayones con espacio para portátil de 14", organizador central con cierre y correa larga.',
    specs: [
      'Cuero colombiano graneado · Base con topes metálicos',
      'Compartimento central acolchado + 2 bolsillos rápidos',
      'Incluye bolsa guardapolvo en algodón crudo',
    ],
    gender: 'Mujer',
    isFlashDeal: true,
    isTopSeller: true,
    variants: [
      { id: 'v-crema', label: 'Crema Travertino', colorHex: '#E5DEC9', stock: 7 },
      { id: 'v-negro', label: 'Negro Obsidiana', colorHex: '#18181B', stock: 5 },
      { id: 'v-conac', label: 'Caramelo Tostado', colorHex: '#8C4F20', stock: 4 },
    ],
  },
  {
    id: 'acc-mujer-collar-oro',
    code: '17.2',
    categoryId: 'optics-film',
    department: 'moda-mujer',
    segment: 'accesorios-mujer',
    brand: 'Maison Solis',
    isBestBrand: true,
    officialStoreId: 'atelier-bogota',
    name: 'Collar Minimalista Medallón Baño de Oro 18k',
    shortLabel: 'Collar Oro 18k',
    price: 89900,
    originalPrice: 149900,
    discountPercent: 40,
    rating: 4.9,
    reviewCount: 121,
    soldCount: 480,
    viewsCount: 3820,
    image: IMG.womensGoldNecklace,
    imageAlt: 'Collar femenino minimalista con dije medallón pulido en baño de oro 18k',
    description:
      'Cadena tipo serpiente fina en acero quirúrgico 316L hipoalergénico con triple baño de oro 18k resistente al agua y dije orgánico pulido.',
    specs: [
      'Acero quirúrgico 316L + triple baño oro 18k PVD',
      'Hipoalergénico libre de níquel · Largo 42 + 5 cm',
      'Caja joyero de terciopelo incluida',
    ],
    gender: 'Mujer',
    isFlashDeal: true,
    isTopSeller: true,
    variants: [
      { id: 'v-oro', label: 'Oro 18k PVD', colorHex: '#C49A45', stock: 12 },
      { id: 'v-plata', label: 'Plata Pulida', colorHex: '#D4D4D8', stock: 8 },
    ],
  },
  {
    id: 'acc-mujer-aretes-argolla',
    code: '17.3',
    categoryId: 'optics-film',
    department: 'moda-mujer',
    segment: 'accesorios-mujer',
    brand: 'Maison Solis',
    isBestBrand: true,
    officialStoreId: 'atelier-bogota',
    name: 'Aretes Argolla Gruesa Hueca Baño de Oro 18k',
    shortLabel: 'Argollas Oro',
    price: 68900,
    originalPrice: 114900,
    discountPercent: 40,
    rating: 4.8,
    reviewCount: 138,
    soldCount: 610,
    viewsCount: 3350,
    image: IMG.womensGoldHoops,
    imageAlt: 'Par de aretes tipo argolla escultórica gruesa liviana en baño de oro 18k',
    description:
      'Argollas esculturales de silueta ovalada ultraligeras (4.2 g por par) para uso continuo sin halar el lóbulo, con poste hipoalergénico.',
    specs: [
      'Peso pluma 4.2 g · Altura 24 mm',
      'Cierre click seguro resistente al uso diario',
      'Acabado espejo resistente al sudor y agua',
    ],
    gender: 'Mujer',
    isFlashDeal: false,
    isTopSeller: true,
    variants: [
      { id: 'v-oro', label: 'Dorado Espejo', colorHex: '#C49A45', stock: 14 },
      { id: 'v-plata', label: 'Plateado Rodio', colorHex: '#E4E4E7', stock: 9 },
    ],
  },
  {
    id: 'acc-mujer-gafas-cateye',
    code: '17.4',
    categoryId: 'optics-film',
    department: 'moda-mujer',
    segment: 'accesorios-mujer',
    brand: 'Optics Lab',
    isBestBrand: true,
    officialStoreId: 'optics-lab-co',
    name: 'Gafas de Sol Cat-Eye Acetato Carey UV400',
    shortLabel: 'Gafas Cat-Eye',
    price: 98900,
    originalPrice: 189900,
    discountPercent: 48,
    rating: 4.9,
    reviewCount: 112,
    soldCount: 430,
    viewsCount: 3760,
    image: IMG.womensCateyeGlasses,
    imageAlt: 'Gafas de sol femeninas silueta cat-eye en acetato carey ámbar con protección UV400',
    description:
      'Montura femenina angulada en acetato vegetal pulido a mano con cristales orgánicos degradados polarizados 100% UV400.',
    specs: [
      'Lente polarizado categoría 3 anti-reflejo',
      'Acetato Mazzucchelli hipoalergénico',
      'Incluye estuche rígido y paño microfibra',
    ],
    gender: 'Mujer',
    isFlashDeal: true,
    isTopSeller: false,
    variants: [
      { id: 'v-carey', label: 'Carey Miel', colorHex: '#9A4E22', stock: 8 },
      { id: 'v-negro', label: 'Negro Brillante', colorHex: '#18181B', stock: 6 },
    ],
  },
  {
    id: 'acc-mujer-reloj-fino',
    code: '17.5',
    categoryId: 'optics-film',
    department: 'moda-mujer',
    segment: 'accesorios-mujer',
    brand: 'Optics Lab',
    isBestBrand: true,
    officialStoreId: 'optics-lab-co',
    name: 'Reloj de Pulso Fino Esfera Nácar Dorado 28mm',
    shortLabel: 'Reloj Nácar 28mm',
    price: 189900,
    originalPrice: 319900,
    discountPercent: 41,
    rating: 4.8,
    reviewCount: 94,
    soldCount: 320,
    viewsCount: 3190,
    image: IMG.womensSlimWatch,
    imageAlt: 'Reloj femenino delgado de pulso dorado con esfera blanca nacarada de 28mm',
    description:
      'Caja ultrafina de 6.8 mm con esfera de madreperla auténtica y brazalete de eslabones ajustables sin herramientas en acero dorado.',
    specs: [
      'Caja 28mm · Movimiento de cuarzo japonés silencioso',
      'Cristal mineral zafiro resistente a rayones',
      'Resistencia salpicaduras 3 ATM',
    ],
    gender: 'Mujer',
    isFlashDeal: false,
    isTopSeller: true,
    variants: [
      { id: 'v-oro', label: 'Dorado Champán', colorHex: '#C49A45', stock: 7 },
      { id: 'v-plata', label: 'Acero Plata', colorHex: '#D4D4D8', stock: 5 },
    ],
  },
  {
    id: 'acc-mujer-panoleta-seda',
    code: '17.6',
    categoryId: 'moda-atelier',
    department: 'moda-mujer',
    segment: 'accesorios-mujer',
    brand: 'Maison Solis',
    isBestBrand: true,
    officialStoreId: 'atelier-bogota',
    name: 'Pañoleta Satinada Seda Botanical Marfil 70×70cm',
    shortLabel: 'Pañoleta Seda',
    price: 64900,
    originalPrice: 109900,
    discountPercent: 41,
    rating: 4.8,
    reviewCount: 79,
    soldCount: 295,
    viewsCount: 2420,
    image: IMG.womensSilkScarf,
    imageAlt: 'Pañoleta cuadrada en seda satinada marfil con marco dorado y detalle botánico',
    description:
      'Pañuelo cuadrado versátil para cuello, cabello o asa de bolso, estampado en sarga de seda morera con dobladillo enrollado a mano.',
    specs: [
      'Medidas 70 × 70 cm · Sarga seda morera 14 momme',
      'Estampado botánico exclusivo de baja tirada',
      'Presentación en sobre regalo editorial',
    ],
    gender: 'Mujer',
    isFlashDeal: false,
    isTopSeller: false,
    variants: [
      { id: 'v-marfil', label: 'Marfil & Terracota', colorHex: '#C84B28', stock: 11 },
      { id: 'v-bosque', label: 'Crema & Bosque', colorHex: '#045743', stock: 8 },
    ],
  },

  // 18 EXPANSIÓN HOGAR
  {
    id: 'hogar-lampara-mesa-lino',
    code: '18.1',
    categoryId: 'living-objects',
    department: 'hogar',
    segment: 'hogar',
    brand: 'Studio Medellín',
    isBestBrand: true,
    officialStoreId: 'botanic-house',
    name: 'Lámpara de Mesa Cerámica Escultórica & Lino',
    shortLabel: 'Lámpara Cerámica',
    price: 164900,
    originalPrice: 279900,
    discountPercent: 41,
    rating: 4.9,
    reviewCount: 134,
    soldCount: 410,
    viewsCount: 4620,
    image: IMG.tableLamp,
    imageAlt: 'Lámpara de mesa en cerámica mate crema con pantalla tambor en lino avena sobre travertino',
    description:
      'Base orgánica torneada en cerámica mate con pantalla en lino natural que difunde luz cálida ambiental sin deslumbramiento para sala o alcoba.',
    specs: [
      'Altura total 38 cm · Rosca estándar E27 (incluye LED cálido 2700K)',
      'Cable trenzado textil de 1.8m con interruptor de paso',
      'Base con fieltro protector anti-rayones',
    ],
    materialLabel: 'Cerámica & Lino',
    isFlashDeal: true,
    isTopSeller: true,
    variants: [
      { id: 'v-crema', label: 'Crema & Lino Avena', colorHex: '#E7E2D8', stock: 8 },
      { id: 'v-piedra', label: 'Gris Piedra', colorHex: '#78716C', stock: 5 },
    ],
  },
  {
    id: 'hogar-sabanas-algodon',
    code: '18.2',
    categoryId: 'living-objects',
    department: 'hogar',
    segment: 'hogar',
    brand: 'Botanic House',
    isBestBrand: true,
    officialStoreId: 'botanic-house',
    name: 'Juego de Sábanas Algodón Peinado 400 Hilos Blanco',
    shortLabel: 'Sábanas 400 Hilos',
    price: 149900,
    originalPrice: 249900,
    discountPercent: 40,
    rating: 4.9,
    reviewCount: 226,
    soldCount: 890,
    viewsCount: 5110,
    image: IMG.homeCottonBedding,
    imageAlt: 'Juego de sábanas dobladas en algodón satín de 400 hilos color blanco hotelero',
    description:
      'Tejido satín de fibra larga 100% algodón que regula la temperatura nocturna; incluye sábana ajustable profunda (35 cm), encimera y 2 fundas.',
    specs: [
      '100% Algodón peinado 400 hilos real · Tacto hotelero',
      'Bolsillo ajustable profundo hasta colchones de 35 cm',
      'Set de 4 piezas: ajustable, encimera y 2 fundas',
    ],
    materialLabel: 'Algodón 400 Hilos',
    isFlashDeal: true,
    isTopSeller: true,
    variants: [
      { id: 'v-doble', label: 'Doble (140×190)', colorHex: '#FAF9F6', stock: 9 },
      { id: 'v-queen', label: 'Queen (160×190)', colorHex: '#FAF9F6', stock: 12, priceDelta: 20000 },
      { id: 'v-king', label: 'King (200×200)', colorHex: '#E7E5E4', stock: 6, priceDelta: 45000 },
    ],
  },
  {
    id: 'hogar-prensa-francesa',
    code: '18.3',
    categoryId: 'electro-lab',
    department: 'hogar',
    segment: 'hogar',
    brand: 'Wecom Barista',
    isBestBrand: true,
    officialStoreId: 'studio-medellin',
    name: 'Cafetera Prensa Francesa Doble Pared Acero Inox 1L',
    shortLabel: 'Prensa Inox 1L',
    price: 94900,
    originalPrice: 169900,
    discountPercent: 44,
    rating: 4.8,
    reviewCount: 168,
    soldCount: 640,
    viewsCount: 3890,
    image: IMG.homeFrenchPress,
    imageAlt: 'Cafetera prensa francesa térmica en acero inoxidable cepillado de 1 litro',
    description:
      'Construcción de doble pared aislada al vacío que mantiene el café caliente por 60 minutos con doble filtro de malla fina libre de borra.',
    specs: [
      'Capacidad 1 Litro (8 tazas) · Acero 304 grado alimenticio',
      'Doble filtro micro-perforado desmontable para lavado fácil',
      'Irrompible · Apta para lavavajillas',
    ],
    materialLabel: 'Acero Inoxidable',
    isFlashDeal: false,
    isTopSeller: true,
    variants: [
      { id: 'v-inox', label: 'Acero Cepillado 1L', colorHex: '#9CA3AF', stock: 11 },
      { id: 'v-negro', label: 'Negro Mate 1L', colorHex: '#18181B', stock: 7 },
    ],
  },
  {
    id: 'hogar-vajilla-ceramica',
    code: '18.4',
    categoryId: 'living-objects',
    department: 'hogar',
    segment: 'hogar',
    brand: 'Botanic House',
    isBestBrand: true,
    officialStoreId: 'botanic-house',
    name: 'Vajilla Cerámica Gres Mate × 12 Piezas (4 Puestos)',
    shortLabel: 'Vajilla Gres ×12',
    price: 219900,
    originalPrice: 369900,
    discountPercent: 41,
    rating: 4.9,
    reviewCount: 145,
    soldCount: 410,
    viewsCount: 4020,
    image: IMG.homeCeramicDinnerware,
    imageAlt: 'Juego de vajilla artesanal en cerámica gres color hueso mate de 12 piezas',
    description:
      'Set de 4 puestos horneado a alta temperatura resistente a marcas de cubiertos: 4 platos llanos, 4 platos de postre y 4 bowls hondos.',
    specs: [
      'Cerámica gres esmaltada libre de plomo (Boyacá)',
      '12 piezas apilables · Apta microondas y lavavajillas',
      'Borde orgánico grueso resistente a desportillado',
    ],
    materialLabel: 'Cerámica Gres',
    isFlashDeal: true,
    isTopSeller: true,
    variants: [
      { id: 'v-hueso', label: 'Hueso Mate × 12', colorHex: '#E7E5DF', stock: 8 },
      { id: 'v-salvia', label: 'Salvia Mate × 12', colorHex: '#526A58', stock: 5 },
    ],
  },
  {
    id: 'hogar-cobija-plaid',
    code: '18.5',
    categoryId: 'living-objects',
    department: 'hogar',
    segment: 'hogar',
    brand: 'Botanic House',
    isBestBrand: false,
    officialStoreId: 'botanic-house',
    name: 'Cobija Plaid Tejido Waffle Algodón Orgánico',
    shortLabel: 'Plaid Waffle',
    price: 109900,
    originalPrice: 179900,
    discountPercent: 39,
    rating: 4.8,
    reviewCount: 118,
    soldCount: 530,
    viewsCount: 3120,
    image: IMG.homeWaffleThrow,
    imageAlt: 'Cobija manta decorativa en tejido waffle de algodón orgánico color avena con flecos',
    description:
      'Manta ligera de textura tridimensional tipo panal para sofá o pie de cama, respirable durante todo el año y suavizada al lavado.',
    specs: [
      'Dimensiones 150 × 200 cm · 100% Algodón orgánico',
      'Flecos tejidos a mano en los extremos',
      'Lavable en máquina ciclo suave sin deformarse',
    ],
    materialLabel: 'Algodón Orgánico',
    isFlashDeal: false,
    isTopSeller: false,
    variants: [
      { id: 'v-avena', label: 'Avena Suave', colorHex: '#D5CEC0', stock: 12 },
      { id: 'v-terracota', label: 'Terracota Suave', colorHex: '#C84B28', stock: 6 },
    ],
  },
  {
    id: 'hogar-difusor-cedro',
    code: '18.6',
    categoryId: 'botanic-lab',
    department: 'hogar',
    segment: 'hogar',
    brand: 'Botanic House',
    isBestBrand: true,
    officialStoreId: 'botanic-house',
    name: 'Difusor Aromas Varillas Bambú + Vela Sándalo & Cedro',
    shortLabel: 'Difusor & Vela',
    price: 69900,
    originalPrice: 124900,
    discountPercent: 44,
    rating: 4.9,
    reviewCount: 194,
    soldCount: 780,
    viewsCount: 3650,
    image: IMG.homeReedDiffuser,
    imageAlt: 'Set de difusor ámbar con varillas de ratán natural y vela artesanal en cera de soya',
    description:
      'Dúo aromático sin ftalatos ni parafina: frasco difusor de 180ml y vela de cera de soya con notas relajantes de sándalo, cedro y bergamota.',
    specs: [
      'Difusor 180 ml (duración 8 semanas) + 6 varillas ratán',
      'Vela cera de soya 100% vegetal (40h de combustión)',
      'Aceites esenciales botánicos certificados',
    ],
    materialLabel: 'Vidrio Ámbar & Soya',
    isFlashDeal: true,
    isTopSeller: true,
    variants: [
      { id: 'v-sandalo', label: 'Sándalo & Cedro', colorHex: '#9A4E22', stock: 14 },
      { id: 'v-te', label: 'Té Blanco & Limoncillo', colorHex: '#045743', stock: 9 },
    ],
  },

  // 19 EXPANSIÓN TECNOLOGÍA
  {
    id: 'tech-teclado-mecanico',
    code: '19.1',
    categoryId: 'tech-core',
    department: 'tecnologia',
    segment: 'tecnologia',
    brand: 'WECOM Tech',
    isBestBrand: true,
    officialStoreId: 'studio-medellin',
    name: 'Teclado Mecánico Inalámbrico 75% Chasis Aluminio',
    shortLabel: 'Teclado 75%',
    price: 249900,
    originalPrice: 399900,
    discountPercent: 38,
    rating: 4.9,
    reviewCount: 156,
    soldCount: 480,
    viewsCount: 4920,
    image: IMG.techMechanicalKeyboard,
    imageAlt: 'Teclado mecánico compacto 75% inalámbrico con chasis de aluminio y teclas PBT bicolor',
    description:
      'Teclado compacto hot-swap con switches táctiles silenciosos, teclas PBT de doble inyección, triple conectividad (Bluetooth/2.4G/USB-C) y soporte Mac/Windows.',
    specs: [
      'Chasis CNC en aluminio anodizado · Formato 75%',
      'Batería 4000 mAh (hasta 180 horas de uso continuo)',
      'Switches lubricados de fábrica silenciosos para oficina',
    ],
    isFlashDeal: true,
    isTopSeller: true,
    variants: [
      { id: 'v-grafito', label: 'Grafito & Terracota', colorHex: '#27272A', stock: 9 },
      { id: 'v-plata', label: 'Aluminio & Marfil', colorHex: '#D4D4D8', stock: 6 },
    ],
  },
  {
    id: 'tech-mouse-vertical',
    code: '19.2',
    categoryId: 'tech-core',
    department: 'tecnologia',
    segment: 'tecnologia',
    brand: 'WECOM Tech',
    isBestBrand: true,
    officialStoreId: 'studio-medellin',
    name: 'Mouse Ergonómico Vertical Silencioso USB-C 4000 DPI',
    shortLabel: 'Mouse Vertical',
    price: 99900,
    originalPrice: 169900,
    discountPercent: 41,
    rating: 4.8,
    reviewCount: 132,
    soldCount: 590,
    viewsCount: 3410,
    image: IMG.techVerticalMouse,
    imageAlt: 'Mouse ergonómico vertical inalámbrico negro mate con rueda metálica dorada',
    description:
      'Ángulo natural de 57° que libera la tensión de muñeca y antebrazo en jornadas largas; clics silenciosos y conexión hasta en 3 equipos.',
    specs: [
      'Ángulo ergonómico 57° · Sensor óptico 800–4000 DPI',
      'Multidispositivo: 2× Bluetooth + receptor 2.4 GHz',
      'Carga rápida USB-C · Hasta 60 días por carga',
    ],
    isFlashDeal: false,
    isTopSeller: true,
    variants: [
      { id: 'v-grafito', label: 'Grafito Mate', colorHex: '#18181B', stock: 12 },
      { id: 'v-piedra', label: 'Gris Piedra', colorHex: '#71717A', stock: 7 },
    ],
  },
  {
    id: 'tech-powerbank-20k',
    code: '19.3',
    categoryId: 'tech-core',
    department: 'tecnologia',
    segment: 'tecnologia',
    brand: 'WECOM Tech',
    isBestBrand: true,
    officialStoreId: 'studio-medellin',
    name: 'Power Bank Aluminio 20.000 mAh Carga Rápida PD 65W',
    shortLabel: 'PowerBank 65W',
    price: 139900,
    originalPrice: 229900,
    discountPercent: 39,
    rating: 4.9,
    reviewCount: 204,
    soldCount: 830,
    viewsCount: 4180,
    image: IMG.techPowerbank20k,
    imageAlt: 'Batería portátil de aluminio anodizado de 20.000 mAh con pantalla LED de porcentaje y 65W',
    description:
      'Potencia real de 65W USB-C Power Delivery capaz de cargar laptops, tablets y teléfonos a máxima velocidad con pantalla digital exacta.',
    specs: [
      'Capacidad 20.000 mAh aprobada para cabina aérea',
      '2 puertos USB-C PD 65W + 1 puerto USB-A QC 3.0',
      'Incluye cable trenzado USB-C 100W de 1m',
    ],
    isFlashDeal: true,
    isTopSeller: true,
    variants: [
      { id: 'v-titanio', label: 'Aluminio Titanio', colorHex: '#9CA3AF', stock: 11 },
      { id: 'v-negro', label: 'Negro Mate', colorHex: '#18181B', stock: 8 },
    ],
  },
  {
    id: 'tech-parlante-tejido',
    code: '19.4',
    categoryId: 'tech-core',
    department: 'tecnologia',
    segment: 'tecnologia',
    brand: 'WECOM Tech',
    isBestBrand: true,
    officialStoreId: 'studio-medellin',
    name: 'Parlante Bluetooth Portátil Tejido Acústico 20W IPX7',
    shortLabel: 'Parlante 20W',
    price: 154900,
    originalPrice: 259900,
    discountPercent: 40,
    rating: 4.8,
    reviewCount: 119,
    soldCount: 495,
    viewsCount: 3320,
    image: IMG.techFabricSpeaker,
    imageAlt: 'Parlante inalámbrico portátil en tejido acústico gris piedra con correa de cuero',
    description:
      'Sonido 360° cálido con radiadores pasivos duales, recubrimiento textil resistente a salpicaduras IPX7 y correa desmontable en cuero.',
    specs: [
      'Potencia real 20W RMS · Emparejamiento estéreo TWS',
      'Resistencia agua/polvo IPX7 · Batería 18 horas',
      'Bluetooth 5.3 + entrada auxiliar 3.5mm',
    ],
    isFlashDeal: false,
    isTopSeller: false,
    variants: [
      { id: 'v-piedra', label: 'Tejido Piedra', colorHex: '#57534E', stock: 9 },
      { id: 'v-bosque', label: 'Verde Bosque', colorHex: '#045743', stock: 5 },
    ],
  },

  // 20 EXPANSIÓN BELLEZA Y SALUD (SKINCARE & PERFUMES)
  {
    id: 'belleza-serum-vitamina-c',
    code: '20.1',
    categoryId: 'botanic-lab',
    department: 'belleza-salud',
    segment: 'belleza-salud',
    brand: 'Atelier Botanica',
    isBestBrand: true,
    officialStoreId: 'botanic-house',
    name: 'Sérum Facial Vitamina C 15% + Ácido Hialurónico 30ml',
    shortLabel: 'Sérum Vit C 15%',
    price: 78900,
    originalPrice: 134900,
    discountPercent: 42,
    rating: 4.9,
    reviewCount: 248,
    soldCount: 1140,
    viewsCount: 5890,
    image: IMG.serumBottle,
    imageAlt: 'Frasco gotero en vidrio ámbar con sérum iluminador de vitamina C sobre pedestal travertino',
    description:
      'Fórmula antioxidante estabilizada con vitamina C al 15%, ácido ferúlico y hialurónico multipeso que unifica el tono e hidrata sin sensación grasa.',
    specs: [
      '30 ml en vidrio ámbar protector UV · pH balanceado 3.5',
      'Sin fragancias sintéticas, alcohol ni parabenos',
      'Registro sanitario INVIMA vigente y lote trazable',
    ],
    gender: 'Unisex',
    volumeSize: '30 ML',
    concentrationType: 'Sérum facial',
    sanitaryRegistry: 'NSOC91402-22CO',
    ingredientsOrMaterials:
      'Aqua, Ascorbic Acid 15%, Sodium Hyaluronate, Ferulic Acid, Panthenol, Tocopherol (Vitamina E).',
    careInstructions:
      'Aplicar 3–4 gotas sobre piel limpia en la mañana antes del protector solar. Conservar bien cerrado lejos del calor.',
    personalUseRestriction: true,
    isFlashDeal: true,
    isTopSeller: true,
    variants: [
      { id: 'v-30ml', label: '30 ML Gotero', colorHex: '#B45309', stock: 18 },
      { id: 'v-50ml', label: '50 ML Profesional', colorHex: '#78350F', stock: 9, priceDelta: 32000 },
    ],
  },
  {
    id: 'belleza-limpiador-botanico',
    code: '20.2',
    categoryId: 'botanic-lab',
    department: 'belleza-salud',
    segment: 'belleza-salud',
    brand: 'Atelier Botanica',
    isBestBrand: true,
    officialStoreId: 'botanic-house',
    name: 'Gel Limpiador Facial Botánico Té Verde & Niacinamida 200ml',
    shortLabel: 'Limpiador Té Verde',
    price: 54900,
    originalPrice: 92900,
    discountPercent: 41,
    rating: 4.8,
    reviewCount: 164,
    soldCount: 790,
    viewsCount: 3910,
    image: IMG.beautyBotanicalCleanser,
    imageAlt: 'Envase dosificador esmerilado con gel limpiador facial botánico de té verde',
    description:
      'Limpiador suave sin sulfatos que retira exceso de sebo, polución y bloqueador manteniendo intacta la barrera lipídica sin resecar.',
    specs: [
      '200 ml con bomba dosificadora precisa',
      'Niacinamida 2% + extracto de té verde orgánico',
      'Apto para piel sensible, mixta y grasa',
    ],
    gender: 'Unisex',
    volumeSize: '200 ML',
    concentrationType: 'Limpiador facial',
    sanitaryRegistry: 'NSOC92018-22CO',
    personalUseRestriction: true,
    isFlashDeal: false,
    isTopSeller: true,
    variants: [
      { id: 'v-200ml', label: '200 ML', colorHex: '#047857', stock: 15 },
    ],
  },
  {
    id: 'belleza-protector-solar',
    code: '20.3',
    categoryId: 'botanic-lab',
    department: 'belleza-salud',
    segment: 'belleza-salud',
    brand: 'Atelier Botanica',
    isBestBrand: true,
    officialStoreId: 'botanic-house',
    name: 'Protector Solar Fluido Toque Seco SPF 50+ UVA/UVB',
    shortLabel: 'Protector SPF 50+',
    price: 64900,
    originalPrice: 109900,
    discountPercent: 41,
    rating: 4.9,
    reviewCount: 287,
    soldCount: 1320,
    viewsCount: 5420,
    image: IMG.beautySunscreenSpf50,
    imageAlt: 'Tubo minimalista crema solar facial toque seco SPF 50+ sin rastro blanco',
    description:
      'Emulsión fluida invisible de rápida absorción sin rastro blanco ni brillos, enriquecida con centella asiática y pantenol.',
    specs: [
      '50 ml · Amplio espectro UVA/UVB + luz azul',
      'Acabado mate invisible apto bajo maquillaje',
      'Resistente al agua y sudor durante 80 minutos',
    ],
    gender: 'Unisex',
    volumeSize: '50 ML',
    concentrationType: 'Fotoprotección SPF 50+',
    sanitaryRegistry: 'NSOC93551-23CO',
    personalUseRestriction: true,
    isFlashDeal: true,
    isTopSeller: true,
    variants: [
      { id: 'v-sincolor', label: 'Invisible 50 ML', colorHex: '#FDE68A', stock: 20 },
      { id: 'v-tono', label: 'Con Toque de Color', colorHex: '#D6B68C', stock: 10 },
    ],
  },
  {
    id: 'belleza-perfume-vetiver',
    code: '20.4',
    categoryId: 'botanic-lab',
    department: 'belleza-salud',
    segment: 'belleza-salud',
    brand: 'Maison Solis',
    isBestBrand: true,
    officialStoreId: 'botanic-house',
    name: 'Perfume Amaderado Vetiver & Cedro EDP 100ml',
    shortLabel: 'Vetiver & Cedro EDP',
    price: 219900,
    originalPrice: 349900,
    discountPercent: 37,
    rating: 4.8,
    reviewCount: 109,
    soldCount: 410,
    viewsCount: 3560,
    image: IMG.beautyVetiverPerfume,
    imageAlt: 'Frasco en vidrio verde bosque con tapa de nogal para perfume Vetiver y Cedro EDP',
    description:
      'Composición terrosa y sofisticada de vetiver haitiano, cedro del Atlas, pimienta negra y toronja fresca con estela limpia todo el día.',
    specs: [
      'Concentración Eau de parfum (EDP) 18% aceites',
      'Familia olfativa Amaderado Seco',
      'Tapa en madera de nogal natural',
    ],
    gender: 'Unisex',
    volumeSize: '100 ML',
    concentrationType: 'Eau de parfum (EDP)',
    olfactiveFamily: 'Amaderado',
    olfactiveNotes: ['Vetiver', 'Cedro', 'Pimienta'],
    sanitaryRegistry: 'NSOC88904-21CO',
    personalUseRestriction: true,
    isFlashDeal: false,
    isTopSeller: false,
    variants: [
      { id: 'v-100ml', label: '100 ML', colorHex: '#065F46', stock: 8 },
    ],
  },

  // 21 EXPANSIÓN FERRETERÍA
  {
    id: 'ferreteria-taladro-20v',
    code: '21.1',
    categoryId: 'electro-lab',
    department: 'ferreteria',
    segment: 'ferreteria',
    brand: 'WECOM Pro Tools',
    isBestBrand: true,
    officialStoreId: 'studio-medellin',
    name: 'Taladro Atornillador Inalámbrico Brushless 20V + 2 Baterías',
    shortLabel: 'Taladro 20V Pro',
    price: 269900,
    originalPrice: 449900,
    discountPercent: 40,
    rating: 4.9,
    reviewCount: 174,
    soldCount: 620,
    viewsCount: 4780,
    image: IMG.hardwareCordlessDrill,
    imageAlt: 'Taladro atornillador inalámbrico brushless 20V rojo terracota con batería litio',
    description:
      'Motor sin escobillas de 55 Nm con 21 niveles de torque, mandril metálico rápido de 1/2" y luz LED de trabajo integrada.',
    specs: [
      'Motor Brushless 20V · 2 velocidades (0–450 / 0–1650 RPM)',
      'Incluye 2 baterías litio 2.0Ah + cargador rápido',
      'Maletín rígido + set de 12 brocas y puntas',
    ],
    materialLabel: 'Acero & Litio 20V',
    isFlashDeal: true,
    isTopSeller: true,
    variants: [
      { id: 'v-kit', label: 'Kit 2 Baterías', colorHex: '#C84B28', stock: 9 },
      { id: 'v-solo', label: '1 Batería + Maletín', colorHex: '#27272A', stock: 6, priceDelta: -45000 },
    ],
  },
  {
    id: 'ferreteria-cinta-laser',
    code: '21.2',
    categoryId: 'electro-lab',
    department: 'ferreteria',
    segment: 'ferreteria',
    brand: 'WECOM Pro Tools',
    isBestBrand: false,
    officialStoreId: 'studio-medellin',
    name: 'Medidor Láser Digital 40m + Cinta Métrica 5m 2 en 1',
    shortLabel: 'Láser & Cinta 2en1',
    price: 89900,
    originalPrice: 149900,
    discountPercent: 40,
    rating: 4.8,
    reviewCount: 112,
    soldCount: 470,
    viewsCount: 2950,
    image: IMG.hardwareLaserTape,
    imageAlt: 'Medidor láser digital de 40 metros combinado con cinta métrica metálica de 5m',
    description:
      'Combina medición láser instantánea de hasta 40 metros con flexómetro clásico de acero recubierto en nailon de 5 metros y carga USB-C.',
    specs: [
      'Precisión láser ±2 mm · Cálculos de área y volumen',
      'Pantalla OLED retroiluminada de alto contraste',
      'Carcasa engomada resistente a caídas de obra',
    ],
    materialLabel: 'ABS Engomado',
    isFlashDeal: false,
    isTopSeller: true,
    variants: [
      { id: 'v-40m', label: '40m + 5m USB-C', colorHex: '#18181B', stock: 13 },
    ],
  },
  {
    id: 'ferreteria-destornilladores-18',
    code: '21.3',
    categoryId: 'electro-lab',
    department: 'ferreteria',
    segment: 'ferreteria',
    brand: 'WECOM Pro Tools',
    isBestBrand: false,
    officialStoreId: 'studio-medellin',
    name: 'Set Destornilladores Precisión Magnéticos S2 × 18 Pzas',
    shortLabel: 'Destornilladores ×18',
    price: 48900,
    originalPrice: 89900,
    discountPercent: 46,
    rating: 4.7,
    reviewCount: 95,
    soldCount: 540,
    viewsCount: 2410,
    image: IMG.hardwarePrecisionDrivers,
    imageAlt: 'Estuche organizado con 18 destornilladores y puntas magnéticas en acero S2',
    description:
      'Puntas imantadas en acero S2 de alta dureza para electrónica, relojes, bicicletas, laptops y ajustes finos en el hogar.',
    specs: [
      'Acero herramienta S2 60 HRC anti-desgaste',
      'Incluye Torx, Phillips, Plano, Hex y Tri-wing',
      'Estuche compacto tipo libro con seguro magnético',
    ],
    materialLabel: 'Acero S2',
    isFlashDeal: true,
    isTopSeller: false,
    variants: [
      { id: 'v-18', label: 'Set 18 Piezas', colorHex: '#C84B28', stock: 16 },
    ],
  },
  {
    id: 'ferreteria-linterna-led',
    code: '21.4',
    categoryId: 'electro-lab',
    department: 'ferreteria',
    segment: 'ferreteria',
    brand: 'WECOM Pro Tools',
    isBestBrand: false,
    officialStoreId: 'studio-medellin',
    name: 'Linterna LED Aluminio Aeronáutico 1800 Lm USB-C',
    shortLabel: 'Linterna 1800 Lm',
    price: 62900,
    originalPrice: 109900,
    discountPercent: 43,
    rating: 4.8,
    reviewCount: 141,
    soldCount: 670,
    viewsCount: 2790,
    image: IMG.hardwareLedFlashlight,
    imageAlt: 'Linterna táctica recargable USB-C en aluminio anodizado negro con aro dorado',
    description:
      'Haz regulable zoom de largo alcance (hasta 280m), 4 modos de intensidad, base imantada y sellado impermeable IPX6 para taller o camping.',
    specs: [
      '1800 Lúmenes reales · Aluminio aeronáutico anodizado',
      'Batería 21700 recargable USB-C hasta 12h autonomía',
      'Base magnética manos libres para capó o tablero',
    ],
    materialLabel: 'Aluminio 6061',
    isFlashDeal: false,
    isTopSeller: false,
    variants: [
      { id: 'v-negro', label: 'Negro Anodizado', colorHex: '#18181B', stock: 12 },
    ],
  },

  // 22 EXPANSIÓN MASCOTAS
  {
    id: 'mascotas-cama-ortopedica',
    code: '22.1',
    categoryId: 'living-objects',
    department: 'mascotas',
    segment: 'mascotas',
    brand: 'Nórdica Pet',
    isBestBrand: true,
    officialStoreId: 'studio-medellin',
    name: 'Cama Ortopédica Viscoelástica Lino Lavable Mascotas',
    shortLabel: 'Cama Ortopédica',
    price: 159900,
    originalPrice: 259900,
    discountPercent: 38,
    rating: 4.9,
    reviewCount: 168,
    soldCount: 540,
    viewsCount: 4120,
    image: IMG.petsOrthopedicBed,
    imageAlt: 'Cama ortopédica rectangular para perro o gato tapizada en lino arena desenfundable',
    description:
      'Núcleo ortopédico de espuma viscoelástica que alivia articulaciones y bordes envolventes con funda 100% desenfundable lavable en máquina.',
    specs: [
      'Espuma viscoelástica Memory Foam de alta densidad',
      'Funda en lino técnico repelente a pelos con cremallera oculta',
      'Base antideslizante impermeable inferior',
    ],
    materialLabel: 'Lino & Memory Foam',
    isFlashDeal: true,
    isTopSeller: true,
    variants: [
      { id: 'v-m', label: 'Mediana (75×60 cm)', colorHex: '#D6CBB8', stock: 8 },
      { id: 'v-l', label: 'Grande (100×80 cm)', colorHex: '#78716C', stock: 5, priceDelta: 35000 },
    ],
  },
  {
    id: 'mascotas-arnes-ergonomico',
    code: '22.2',
    categoryId: 'living-objects',
    department: 'mascotas',
    segment: 'mascotas',
    brand: 'Nórdica Pet',
    isBestBrand: true,
    officialStoreId: 'studio-medellin',
    name: 'Arnés Ergonómico Anti-Tirones + Correa 1.8m Bosque',
    shortLabel: 'Arnés + Correa',
    price: 79900,
    originalPrice: 129900,
    discountPercent: 38,
    rating: 4.8,
    reviewCount: 142,
    soldCount: 690,
    viewsCount: 3340,
    image: IMG.petsErgonomicHarness,
    imageAlt: 'Arnés ergonómico acolchado verde bosque con herrajes dorados y correa a juego',
    description:
      'Distribuye la presión en el pecho sin presionar la tráquea; incluye anillo frontal anti-tirón, banda reflectiva nocturna y correa acolchada.',
    specs: [
      'Tejido Air-Mesh transpirable + nylon de alta tracción',
      'Doble argolla en acero inoxidable (pecho y espalda)',
      'Ajustable en 4 puntos para calce anatómico',
    ],
    materialLabel: 'Nylon & Air-Mesh',
    isFlashDeal: false,
    isTopSeller: true,
    variants: [
      { id: 'v-s', label: 'Talla S (4–9 kg)', colorHex: '#045743', stock: 10 },
      { id: 'v-m', label: 'Talla M (10–22 kg)', colorHex: '#045743', stock: 11 },
      { id: 'v-l', label: 'Talla L (23–38 kg)', colorHex: '#18181B', stock: 6 },
    ],
  },
  {
    id: 'mascotas-fuente-ceramica',
    code: '22.3',
    categoryId: 'living-objects',
    department: 'mascotas',
    segment: 'mascotas',
    brand: 'Nórdica Pet',
    isBestBrand: true,
    officialStoreId: 'studio-medellin',
    name: 'Fuente de Agua Silenciosa Cerámica Higiénica 2L',
    shortLabel: 'Fuente Cerámica 2L',
    price: 119900,
    originalPrice: 199900,
    discountPercent: 40,
    rating: 4.9,
    reviewCount: 127,
    soldCount: 430,
    viewsCount: 3780,
    image: IMG.petsCeramicFountain,
    imageAlt: 'Fuente bebedero automática silenciosa en cerámica blanca de 2 litros para gatos y perros',
    description:
      'Circulación continua ultra silenciosa (< 28 dB) que oxigena y filtra impurezas motivando a gatos y perros a beber agua fresca todo el día.',
    specs: [
      'Cerámica vitrificada fácil de esterilizar (cero acné felino)',
      'Incluye 3 filtros de carbón activado + bomba USB silenciosa',
      'Capacidad 2.0 Litros · Apto para lavado en lavavajillas',
    ],
    materialLabel: 'Cerámica Vitrificada',
    isFlashDeal: true,
    isTopSeller: true,
    variants: [
      { id: 'v-blanco', label: 'Cerámica Blanca 2L', colorHex: '#FAF9F6', stock: 9 },
    ],
  },
  {
    id: 'mascotas-cepillo-deslanador',
    code: '22.4',
    categoryId: 'living-objects',
    department: 'mascotas',
    segment: 'mascotas',
    brand: 'Nórdica Pet',
    isBestBrand: false,
    officialStoreId: 'studio-medellin',
    name: 'Cepillo Deslanador Doble Acción Mango Haya & Inox',
    shortLabel: 'Cepillo Deslanador',
    price: 42900,
    originalPrice: 74900,
    discountPercent: 43,
    rating: 4.7,
    reviewCount: 114,
    soldCount: 740,
    viewsCount: 2510,
    image: IMG.petsGroomingBrush,
    imageAlt: 'Cepillo de cuidado para mascotas con mango ergonómico de madera haya y cerdas protegidas',
    description:
      'Remueve hasta el 90% del subpelo muerto sin raspar la piel gracias a sus puntas redondeadas de acero inoxidable y botón de autolimpieza.',
    specs: [
      'Púas curvas en acero inox con puntas redondeadas suaves',
      'Mango ergonómico en madera natural de haya',
      'Botón retráctil para liberar pelo en un clic',
    ],
    materialLabel: 'Madera Haya & Inox',
    isFlashDeal: false,
    isTopSeller: false,
    variants: [
      { id: 'v-unico', label: 'Tamaño Universal', colorHex: '#B9956B', stock: 16 },
    ],
  },

  // 23 EXPANSIÓN JUGUETES
  {
    id: 'juguetes-pista-tren',
    code: '23.1',
    categoryId: 'living-objects',
    department: 'juguetes',
    segment: 'juguetes',
    brand: 'Kubo Estudio',
    isBestBrand: true,
    officialStoreId: 'studio-medellin',
    name: 'Pista Tren Ferroviaria Madera Haya × 28 Piezas',
    shortLabel: 'Tren Madera ×28',
    price: 114900,
    originalPrice: 189900,
    discountPercent: 40,
    rating: 4.9,
    reviewCount: 136,
    soldCount: 460,
    viewsCount: 3840,
    image: IMG.toysWoodenTrain,
    imageAlt: 'Circuito ferroviario en madera natural de haya con locomotora magnética y vagones de colores',
    description:
      'Circuito modular en madera de haya maciza compatible con vías estándar; incluye locomotora, 2 vagones con acople magnético y puente curvo.',
    specs: [
      '28 piezas en madera de haya pulida sin astillas',
      'Pintura ecológica certificada libre de plomo EN-71',
      'Edad recomendada: 3 a 8 años',
    ],
    materialLabel: 'Madera de Haya',
    isFlashDeal: true,
    isTopSeller: true,
    variants: [
      { id: 'v-28', label: 'Set 28 Piezas', colorHex: '#C84B28', stock: 10 },
    ],
  },
  {
    id: 'juguetes-memoria-botanica',
    code: '23.2',
    categoryId: 'living-objects',
    department: 'juguetes',
    segment: 'juguetes',
    brand: 'Kubo Estudio',
    isBestBrand: true,
    officialStoreId: 'studio-medellin',
    name: 'Juego de Memoria Botánica Madera × 24 Fichas',
    shortLabel: 'Memoria Madera',
    price: 46900,
    originalPrice: 79900,
    discountPercent: 41,
    rating: 4.8,
    reviewCount: 89,
    soldCount: 520,
    viewsCount: 2490,
    image: IMG.toysBotanicMemory,
    imageAlt: 'Juego de memoria con 24 fichas gruesas de madera ilustradas con formas botánicas',
    description:
      'Fichas gruesas de fácil agarre impresas con tintas vegetales de alto contraste para estimular concentración y memoria visual en familia.',
    specs: [
      '24 fichas (12 pares) de 6×6 cm en abedul macizo',
      'Bolsa de tela orgánica incluida para viaje',
      'Edad recomendada: desde 2.5 años',
    ],
    materialLabel: 'Madera Abedul',
    isFlashDeal: false,
    isTopSeller: false,
    variants: [
      { id: 'v-24', label: '24 Fichas', colorHex: '#045743', stock: 14 },
    ],
  },
  {
    id: 'juguetes-rompecabezas-3d',
    code: '23.3',
    categoryId: 'living-objects',
    department: 'juguetes',
    segment: 'juguetes',
    brand: 'Kubo Estudio',
    isBestBrand: false,
    officialStoreId: 'studio-medellin',
    name: 'Rompecabezas Arquitectónico 3D Cubos Madera Natural',
    shortLabel: 'Puzzle 3D Madera',
    price: 58900,
    originalPrice: 99900,
    discountPercent: 41,
    rating: 4.8,
    reviewCount: 74,
    soldCount: 340,
    viewsCount: 2210,
    image: IMG.toys3dPuzzle,
    imageAlt: 'Rompecabezas geométrico tridimensional armado con módulos de madera natural encastrables',
    description:
      'Desafío espacial táctil con 16 piezas geométricas encastrables y cuaderno de 40 retos progresivos de visión espacial para niños y adultos.',
    specs: [
      'Madera maciza de roble y haya acabada con cera de abejas',
      'Incluye guía ilustrada con 40 desafíos de lógica',
      'Edad recomendada: 6+ años',
    ],
    materialLabel: 'Roble & Haya',
    isFlashDeal: false,
    isTopSeller: false,
    variants: [
      { id: 'v-natural', label: 'Tonos Naturales', colorHex: '#BA976B', stock: 11 },
    ],
  },
  {
    id: 'juguetes-cocina-mini',
    code: '23.4',
    categoryId: 'living-objects',
    department: 'juguetes',
    segment: 'juguetes',
    brand: 'Kubo Estudio',
    isBestBrand: true,
    officialStoreId: 'studio-medellin',
    name: 'Set Cocina Miniatura Madera & Utensilios × 12 Piezas',
    shortLabel: 'Set Cocina ×12',
    price: 89900,
    originalPrice: 149900,
    discountPercent: 40,
    rating: 4.9,
    reviewCount: 118,
    soldCount: 410,
    viewsCount: 3190,
    image: IMG.toysMiniKitchen,
    imageAlt: 'Set infantil de cocina simbólica en madera pintada al agua con olla, sartén y utensilios',
    description:
      'Juego simbólico duradero con olla, sartén, tapa, cucharones, salero y alimentos en madera torneada para fomentar creatividad compartida.',
    specs: [
      '12 piezas de juego simbólico resistentes a golpes',
      'Bordes suaves lijados a mano y pinturas al agua atóxicas',
      'Edad recomendada: 3 a 7 años',
    ],
    materialLabel: 'Madera Pintada Al Agua',
    isFlashDeal: true,
    isTopSeller: true,
    variants: [
      { id: 'v-terracota', label: 'Terracota & Crema', colorHex: '#C84B28', stock: 9 },
    ],
  },
];

function inferDepartment(product: Product): Exclude<DepartmentId, 'all'> {
  if (product.department) return product.department;
  if (product.id === 'botanic-tijera-poda') return 'ferreteria';
  if (product.id.includes('blazer') || product.id.includes('bolso') || product.id.includes('bandolera')) {
    return 'moda-mujer';
  }
  switch (product.categoryId) {
    case 'tech-core':
    case 'electro-lab':
      return 'tecnologia';
    case 'moda-atelier':
    case 'footwear-studio':
    case 'optics-film':
    case 'carry-travel':
      return 'moda-hombre';
    case 'living-objects':
    case 'botanic-lab':
    default:
      return 'hogar';
  }
}

function inferBrand(product: Product): { brand: string; isBestBrand: boolean } {
  if (product.brand) {
    return { brand: product.brand, isBestBrand: Boolean(product.isBestBrand) };
  }
  switch (product.categoryId) {
    case 'tech-core':
      return { brand: 'WECOM Tech', isBestBrand: true };
    case 'moda-atelier':
    case 'carry-travel':
      return { brand: 'Atelier Bogotá', isBestBrand: true };
    case 'optics-film':
      return { brand: 'Optics Lab', isBestBrand: true };
    case 'electro-lab':
      return { brand: 'Wecom Barista', isBestBrand: true };
    case 'footwear-studio':
      return { brand: 'Studio Footwear', isBestBrand: false };
    case 'botanic-lab':
      return { brand: 'Botanic House', isBestBrand: false };
    case 'living-objects':
    default:
      return { brand: 'Studio Medellín', isBestBrand: false };
  }
}

function buildWholesaleTiers(price: number): WholesaleTier[] {
  const tier6 = Math.round((price * 0.88) / 100) * 100;
  const tier12 = Math.round((price * 0.82) / 100) * 100;
  const tier24 = Math.round((price * 0.75) / 100) * 100;
  return [
    { minQty: 6, label: 'Media docena (6+ uds)', unitPriceCop: tier6 },
    { minQty: 12, label: 'Docena (12+ uds)', unitPriceCop: tier12 },
    { minQty: 24, label: 'Paca (24+ uds)', unitPriceCop: tier24 },
  ];
}

interface ProductEditorialDetail {
  ingredientsOrMaterials: string;
  careInstructions: string;
  usageHistory: string;
  highlights: [string, string, string];
}

const PRODUCT_EDITORIAL_DETAILS: Record<string, ProductEditorialDetail> = {
  'tech-iphone-x1': {
    ingredientsOrMaterials:
      'Aleación de titanio grado 5 mecanizado CNC, cristal Ceramic Shield mate y módulo triple de lentes con recubrimiento zafiro antirreflejo.',
    careInstructions:
      'Limpiar la pantalla con paño de microfibra seco. Utilizar cargadores USB-C PD certificados de hasta 65W.',
    usageHistory:
      'Diseñado para creadores y usuarios exigentes: captura retrato nocturno estable, edición RAW móvil fluida y autonomía real de jornada completa.',
    highlights: ['Pantalla 120Hz', 'Acabado en titanio', 'Carga rápida 65W'],
  },
  'tech-studio-anc': {
    ingredientsOrMaterials:
      'Diadema interna en acero resorte, cascos en polímero acústico mate y almohadillas en memory foam tapizadas en cuero proteico transpirable.',
    careInstructions:
      'Guardar en estuche tras su uso y limpiar las almohadillas mensualmente con paño apenas humedecido sin alcohol.',
    usageHistory:
      'Calibrado para aislar oficinas abiertas, cafés o vuelos largos con cancelación híbrida de -42dB y perfil sonoro cálido sin fatiga auditiva.',
    highlights: ['Aislamiento -42dB', 'Comodidad prolongada', 'Batería 52h real'],
  },
  'tech-chrono-watch': {
    ingredientsOrMaterials:
      'Caja de acero inoxidable 316L cepillado a mano, cristal de zafiro curvo y correa intercambiable de piel vacuno curtida vegetal.',
    careInstructions:
      'Enjuagar con agua dulce tras inmersión en piscina o mar (5 ATM) y acondicionar la correa de cuero cada 4 meses.',
    usageHistory:
      'Une estética relojera tradicional con seguimiento cardíaco continuo, control discreto de alertas y dos semanas reales lejos del cargador.',
    highlights: ['Zafiro resistente', 'Autonomía 14 días', 'Diseño delgado'],
  },
  'moda-blazer-pizarra': {
    ingredientsOrMaterials:
      'Tejido plano 65% lana merino ligera · 35% poliéster técnico antiarrugas (280 g/m²), forro interior respirable en viscosa 100%.',
    careInstructions:
      'Lavar preferiblemente en seco. Vaporizar colgado en gancho ancho después de cada uso para liberar pliegues naturales.',
    usageHistory:
      'Patronado con hombro suave estructurado para transicionar de reuniones formales a cenas nocturnas manteniendo caída limpia y libertad de movimiento.',
    highlights: ['Hormaje fiel', 'Caída sastre', 'Tela fresca'],
  },
  'moda-sobrecamisa-lino': {
    ingredientsOrMaterials:
      '70% fibra larga de lino europeo prelavado · 30% algodón orgánico peinado; botones tallados artesanalmente en tagua colombiana.',
    careInstructions:
      'Lavar a máquina en ciclo suave a 30°C con colores similares y secar a la sombra en gancho para conservar textura natural.',
    usageHistory:
      'Pensada como sobrecamisa ligera de clima templado o camisa principal en ciudades cálidas; suaviza progresivamente con cada lavado.',
    highlights: ['Lino respirable', 'Botones de tagua', 'Cero encogimiento'],
  },
  'moda-cuello-merino': {
    ingredientsOrMaterials:
      '100% algodón peinado peruano de anillo hilado en alto gramaje 300 g/m² con cuello acanalado elástico de doble aguja.',
    careInstructions:
      'Lavar al revés en agua fría sin blanqueador y doblar horizontalmente para evitar estiramiento de hombros.',
    usageHistory:
      'Construida para reemplazar camisetas desechables: opacidad total, estructura boxy equilibrada y ribete que no cede tras decenas de lavadas.',
    highlights: ['Algodón 300g grueso', 'Cuello firme', 'Corte boxy'],
  },
  'electro-espresso-compact': {
    ingredientsOrMaterials:
      'Caldera Thermoblock en acero inoxidable 304, cuerpo termoaislado acabado terracota mate y portafiltro comercial sólido de 58mm.',
    careInstructions:
      'Purgar la lanza de vapor inmediatamente tras espumar y descalcificar el circuito cada 90 días con solución cítrica.',
    usageHistory:
      'Lleva extracción barista de 20 bares y crema espesa a barras domésticas compactas en 35 segundos de precalentamiento.',
    highlights: ['Crema densa 20 Bar', 'Calienta en 35s', 'Portafiltro 58mm'],
  },
  'electro-kettle-gooseneck': {
    ingredientsOrMaterials:
      'Cuerpo y boquilla cuello de cisne en acero inoxidable grado alimenticio 304 con pintura electrostática mate y base táctil PID.',
    careInstructions:
      'Evitar llenar por encima de la marca MAX. Limpiar interior con mezcla tibia de agua y ácido cítrico si aparece sarro mineral.',
    usageHistory:
      'Garantiza un hilo de agua laminar constante sobre cafés de filtro V60, Chemex y tés delicados sin salpicaduras ni sobre-extracción.',
    highlights: ['Control grado a grado', 'Vertido estable', 'Función Hold 60m'],
  },
  'electro-bascula-cafe': {
    ingredientsOrMaterials:
      'Plataforma ABS de alta densidad con almohadilla aislante de silicona térmica removible y celda de carga calibrada a 0.1g.',
    careInstructions:
      'Limpiar la silicona con agua jabonosa y evitar sumergir el cuerpo principal. Recargar vía USB-C estándar 5V.',
    usageHistory:
      'Permite repetir exactamente recetas de espresso y filtrados registrando peso en tiempo real y tiempo de extracción al instante.',
    highlights: ['Precisión 0.1g', 'Timer automático', 'Batería USB-C'],
  },
  'living-set-v60': {
    ingredientsOrMaterials:
      'Cerámica gres mineral de Boyacá vitrificada a 1.240°C, libre de plomo y cadmio, con estrías internas en espiral.',
    careInstructions:
      'Enjuagar tras cada preparación para evitar residuos de aceites de café. Apto para lavavajillas bandeja superior.',
    usageHistory:
      'Conserva el calor del lecho de café durante toda la infusión produciendo tazas limpias de dulzor vibrante y cuerpo sedoso.',
    highlights: ['Retiene temperatura', 'Esmalte mate', 'Tazas cómodas'],
  },
  'living-organizadores-bandeja': {
    ingredientsOrMaterials:
      'Compuesto mineral piedra-resina mate de alto peso estable, bases en corcho natural antideslizante e interior forrado en fieltro suave.',
    careInstructions:
      'Sacudir el fieltro con cepillo suave o rodillo atrapa-polvo y limpiar bordes minerales con paño seco o apenas húmedo.',
    usageHistory:
      'Transforma escritorios y mesas de noche manteniendo relojes, lentes, llaves y celular agrupados sin rayar superficies ni lentes.',
    highlights: ['Módulos acoplables', 'Base de corcho', 'Sin rayones'],
  },
  'living-posavasos-piedra': {
    ingredientsOrMaterials:
      '100% piedra natural travertino porosa cortada en bloque con respaldo completo de corcho prensado de 2mm.',
    careInstructions:
      'Enjuagar rápidamente bajo chorro suave si cae café o vino tinto y dejar secar al aire en vertical.',
    usageHistory:
      'Absorbe gotas y condensación de vasos helados evitando aros blancos sobre maderas finas, mármol o lacados.',
    highlights: ['Veta piedra única', 'Absorbe humedad', 'Base protectora'],
  },
  'footwear-court-plum': {
    ingredientsOrMaterials:
      'Capellada en gamuza hidrofugada de pelo fino combinada con cuero plena flor, forro en badana transpirable y suela cupsole Margom cosida.',
    careInstructions:
      'Cepillar en seco en una sola dirección después de usar y aplicar protector repelente en aerosol cada 3 semanas.',
    usageHistory:
      'Silueta atemporal pensada para caminata urbana intensiva con soporte de arco anatómico y costura lateral resistente al despegue.',
    highlights: ['Hormaje fiel', 'Gamuza suave', 'Suela cosida'],
  },
  'footwear-runner-monolith': {
    ingredientsOrMaterials:
      'Malla técnica ripstop de alta ventilación, apliques en gamuza tratada, entresuela EVA dual de 295g y plantilla de carbón activado.',
    careInstructions:
      'Extraer la plantilla y lavar suavemente a mano con agua fría; secar siempre a la sombra lejos de secadoras.',
    usageHistory:
      'Desarrollado para jornadas activas de +10.000 pasos combinando ligereza atlética con estética limpia para oficina creativa.',
    highlights: ['Súper livianos 295g', 'Amortiguación EVA', 'Frescos todo el día'],
  },
  'footwear-kit-limpieza': {
    ingredientsOrMaterials:
      'Espuma limpiadora biodegradable pH neutro, cepillo de madera de haya con cerda natural de caballo, borrador seco para nobuck y paño microfibra.',
    careInstructions:
      'Probar siempre una gota de espuma en zona discreta y retirar el exceso de humedad con el paño seco sin saturar gamuza.',
    usageHistory:
      'Rinde hasta 60 sesiones completas de mantenimiento devolviendo el tono original a tenis de gamuza, cuero, lona y suelas blancas.',
    highlights: ['Rinde 60 usos', 'Cerdas suaves', 'No maltrata gamuza'],
  },
  'optics-solis-carey': {
    ingredientsOrMaterials:
      'Montura tallada en acetato italiano Mazzucchelli de celulosa vegetal, bisagras alemanas de 5 barriles y lentes CR-39 polarizados UV400.',
    careInstructions:
      'Guardar en su estuche rígido al no usar y limpiar los cristales únicamente con paño microfibra y agua tibia neutra.',
    usageHistory:
      'Elimina reflejos intensos en carretera o clima tropical manteniendo fidelidad cromática real y ajuste anatómico equilibrado.',
    highlights: ['Polarizado nítido', 'Acetato sólido', 'Estuche incluido'],
  },
  'optics-blueblock-studio': {
    ingredientsOrMaterials:
      'Armazón ultraligero de 19g en TR-90 bio-acetato flexible y lentes orgánicos CR-39 con doble recubrimiento antirreflejo oleofóbico.',
    careInstructions:
      'Evitar dejarlas expuestas dentro del vehículo al sol directo y usar únicamente el líquido limpiador incluido sin papel abrasivo.',
    usageHistory:
      'Reduce el cansancio ocular y destellos LED durante jornadas largas frente a dos pantallas sin alterar blancos ni colores de diseño.',
    highlights: ['Descanso visual', 'Peso pluma 19g', 'Sin tinte amarillo'],
  },
  'optics-estuche-rigido': {
    ingredientsOrMaterials:
      'Exterior en cuero sintético estructurado grano fino con placas rígidas internas, cierre magnético neodimio e interior micro-gamuza.',
    careInstructions:
      'Limpiar el exterior con paño seco suave. Evitar doblar en dirección contraria a las líneas de pliegue geométrico.',
    usageHistory:
      'Protege monturas delicadas contra aplastamientos dentro de mochilas cargadas y se pliega a 1.2 cm al llevar las gafas puestas.',
    highlights: ['Plegado plano 1.2cm', 'Imán firme', 'Interior suave'],
  },
  'carry-duffel-weekender': {
    ingredientsOrMaterials:
      'Lona pesada 18oz tratada con cera hidrofóbica, correas y bases en cuero vacuno vaqueta curtido vegetal y cremalleras metálicas YKK.',
    careInstructions:
      'Cepillar polvo seco superficialmente con cerda suave; nunca lavar a máquina para preservar la impermeabilización encerada.',
    usageHistory:
      'Optimizada para escapadas de 3 a 5 días bajo cabina aérea sin documentar equipaje, con espacio separado para tenis y laptop de 16".',
    highlights: ['Cabina aérea 40L', 'Lona encerada', 'Bolsillo calzado'],
  },
  'carry-bandolera-bruma': {
    ingredientsOrMaterials:
      'Cuero colombiano 100% plena flor granulado natural, forro textil de alta resistencia y herrajes macizos en acero cepillado.',
    careInstructions:
      'Hidratar el cuero dos veces al año con crema neutra natural y guardar rellena con papel tisú para conservar estructura.',
    usageHistory:
      'Acompaña recorridos diarios o viajes ligeros organizando celular, pasaporte, gafas y libreta con acceso frontal seguro.',
    highlights: ['Cuero real suave', 'Tamaño ideal', 'Herrajes firmes'],
  },
  'carry-tarjetero-mag': {
    ingredientsOrMaterials:
      'Cuero italiano liso de grano compacto con malla interna conductiva RFID/NFC (13.56 MHz) y cantos pulidos y pintados a mano.',
    careInstructions:
      'No sobrecargar más de 8 tarjetas para mantener el ajuste natural de los bolsillos. Limpiar con paño de algodón seco.',
    usageHistory:
      'Perfil ultradelgado de 6 mm pensado para bolsillo delantero sin abultar, protegiendo tarjetas contactless contra lecturas no autorizadas.',
    highlights: ['Ultradelgado 6mm', 'Escudo RFID', 'Tirador rápido'],
  },
  'botanic-bonsai-set': {
    ingredientsOrMaterials:
      'Cerámica gres esmaltada artesanalmente con orificio de drenaje y plato integrado, acompañada de pulverizador en latón sólido 300ml.',
    careInstructions:
      'Vaciar agua estancada del plato tras riegos profundos; secar el latón con paño blando si se prefiere conservar brillo uniforme.',
    usageHistory:
      'Ideal para bonsáis, ficus o suculentas de interior; mantiene raíces oxigenadas mientras humedece follaje en bruma fina.',
    highlights: ['Drenaje limpio', 'Latón macizo', 'Pieza artesanal'],
  },
  'botanic-mister-laton': {
    ingredientsOrMaterials:
      'Depósito y cuerpo en latón sólido cepillado calibre grueso con válvula presurizada interna resistente a sales minerales.',
    careInstructions:
      'Llenar preferiblemente con agua filtrada o reposada para mantener libre de calcificación la micro-boquilla.',
    usageHistory:
      'Aporta humedad ambiental controlada a helechos, monsteras y orquídeas en segundos sin mojar mesas o muros vecinos.',
    highlights: ['Micro-bruma fina', 'Gatillo suave', 'Latón duradero'],
  },
  'botanic-tijera-poda': {
    ingredientsOrMaterials:
      'Hojas forjadas en acero japonés al carbono SK-5 con filo biselado de alta dureza y funda protectora en cuero vaqueta.',
    careInstructions:
      'Secar la hoja tras cada poda y aplicar una gota de aceite camelia o mineral para prevenir oxidación del carbono.',
    usageHistory:
      'Ejecuta cortes limpios de hasta 8mm en tallos, flores y brotes de bonsái favoreciendo cicatrización rápida de la planta.',
    highlights: ['Filo quirúrgico', 'Acero SK-5', 'Funda en cuero'],
  },
  'moda-mujer-tote-atelier': {
    ingredientsOrMaterials:
      '65% lino europeo de fibra larga · 35% seda fría de viscosa respirable con botones naturales tallados en nácar.',
    careInstructions:
      'Lavar en seco o ciclo delicado frío en bolsa protectora. Planchar con vapor medio por el revés.',
    usageHistory:
      'Silueta fluida que aporta estructura elegante sobre camiseta blanca, vestido midi o pantalón sastre sin rigidez ni exceso de calor.',
    highlights: ['Caída fluida', 'Tela fresca lino-seda', 'Calce fiel'],
  },
  'ferreteria-llave-torque': {
    ingredientsOrMaterials:
      'Acero aleado Cromo Vanadio Cr-V tratado térmicamente (58–62 HRC), mecanismo de trinquete de 72 dientes y estuche de aluminio anodizado.',
    careInstructions:
      'Limpiar puntas e imanes con paño seco tras cada ajuste y lubricar suavemente la cabeza del ratchet cada 6 meses.',
    usageHistory:
      'Pensado para mecánica de bicicletas, armado fino de mobiliario y mantenimiento técnico donde espacios estrechos exigen precisión en 5° de giro.',
    highlights: ['72 dientes finos', 'Acero Cr-V duro', 'Estuche organizado'],
  },
  'mascotas-comedero-ceramica': {
    ingredientsOrMaterials:
      'Cuencos en cerámica gres vitrificada libre de plomo (450ml c/u) sobre estructura elevada en roble natural sellado con topes de silicona.',
    careInstructions:
      'Retirar tazones para lavado en lavavajillas o jabón neutro diario; repasar la base de roble con paño levemente húmedo.',
    usageHistory:
      'Eleva alimento y agua al ángulo natural del cuello reduciendo reflujo y derrames en perros pequeños, medianos y gatos.',
    highlights: ['Fácil de lavar', 'Roble estable', 'Postura cómoda'],
  },
  'juguetes-bloques-madera': {
    ingredientsOrMaterials:
      '100% madera maciza de haya europea certificada con cantos suavizados a mano y tintes minerales atóxicos base agua (EN-71).',
    careInstructions:
      'Limpiar con paño ligeramente húmedo y secar al aire dentro o fuera de la bolsa de lona. No sumergir.',
    usageHistory:
      'Estimula coordinación ojo-mano, equilibrio arquitectónico y juego libre lejos de pantallas desde los 3 años.',
    highlights: ['Cantos suaves seguros', 'Madera sólida real', 'Bolsa de guardado'],
  },
};

function buildReviewBreakdown(product: Product): ProductReviewBreakdown {
  if (product.reviewBreakdown) return product.reviewBreakdown;
  const total = Math.max(12, product.reviewCount || 24);
  const fiveRatio = product.rating >= 4.9 ? 0.78 : product.rating >= 4.7 ? 0.68 : 0.56;
  const five = Math.round(total * fiveRatio);
  const four = Math.round(total * 0.22);
  const three = Math.max(1, Math.round(total * 0.06));
  const two = Math.max(0, Math.round(total * 0.02));
  const one = Math.max(0, total - five - four - three - two);

  const customHighlights = PRODUCT_EDITORIAL_DETAILS[product.id]?.highlights;
  const highlights =
    customHighlights ??
    (product.categoryId === 'tech-core' || product.categoryId === 'electro-lab'
      ? ['Acabado sólido', 'Despacho 24h', 'Relación precio']
      : product.categoryId === 'moda-atelier' || product.categoryId === 'footwear-studio'
        ? ['Calidad del material', 'Hormaje fiel', 'Presentación']
        : ['Acabado fiel', 'Empaque seguro', 'Presentación']);

  return { five, four, three, two, one, highlights };
}

function inferSegment(
  product: Product,
  department: Exclude<DepartmentId, 'all'>
): ProductSegmentId {
  if (product.segment) return product.segment;
  if (department === 'moda-hombre') {
    if (
      product.categoryId === 'carry-travel' ||
      product.categoryId === 'optics-film'
    ) {
      return 'accesorios-hombre';
    }
    return 'ropa-hombre';
  }
  if (department === 'moda-mujer') {
    if (
      product.categoryId === 'carry-travel' ||
      product.categoryId === 'optics-film'
    ) {
      return 'accesorios-mujer';
    }
    return 'ropa-mujer';
  }
  return department;
}

function enrichCatalogProduct(product: Product, index: number): Product {
  const department = inferDepartment(product);
  const segment = inferSegment(product, department);
  const { brand, isBestBrand } = inferBrand(product);
  const editorialDetail = PRODUCT_EDITORIAL_DETAILS[product.id];
  const deliveryOptions = product.deliveryOptions ?? {
    arrivesTomorrow: index % 4 !== 3,
    pickupToday: index % 2 === 0,
    homeDelivery: true,
    inStoreStock: product.variants.some((v) => v.stock > 0),
    cities:
      index % 2 === 0
        ? ['Medellín', 'Envigado', 'Usaquén, Bogotá', 'Cali']
        : ['Medellín', 'Usaquén, Bogotá', 'Barranquilla'],
  };

  const fallbackMaterials = product.materialLabel
    ? `Construcción en ${product.materialLabel} con terminaciones calibradas (${product.specs.slice(0, 2).join(' · ')}).`
    : `${product.specs.slice(0, 2).join(' · ')} · Acabado curado de calidad comercial.`;

  return {
    ...product,
    department,
    segment,
    brand,
    isBestBrand,
    wholesaleTiers: product.wholesaleTiers ?? buildWholesaleTiers(product.price),
    deliveryOptions,
    reviewBreakdown: buildReviewBreakdown(product),
    ingredientsOrMaterials:
      product.ingredientsOrMaterials ??
      editorialDetail?.ingredientsOrMaterials ??
      fallbackMaterials,
    careInstructions:
      product.careInstructions ??
      editorialDetail?.careInstructions ??
      'Limpiar suavemente tras su uso, evitar humedad prolongada y conservar en espacio ventilado.',
    usageHistory:
      product.usageHistory ??
      editorialDetail?.usageHistory ??
      product.description,
  };
}

export const PRODUCTS: Product[] = RAW_PRODUCTS.map((p, idx) =>
  enrichCatalogProduct(p, idx)
);

export const WEEKLY_SALES_DATA = [
  { day: 'Lun', amount: 3420000, orders: 22 },
  { day: 'Mar', amount: 4180000, orders: 27 },
  { day: 'Mié', amount: 3890000, orders: 25 },
  { day: 'Jue', amount: 5240000, orders: 34 },
  { day: 'Vie', amount: 6490000, orders: 43 },
  { day: 'Sáb', amount: 7850000, orders: 51 },
  { day: 'Dom', amount: 5910000, orders: 39 },
];
