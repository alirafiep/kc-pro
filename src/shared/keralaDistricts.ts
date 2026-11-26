import type {
  DistrictId,
  DistrictSpec,
  GlassBridgeSpec,
  HarbourSpec,
  HospitalFacility,
  PetrolStationSpec,
  TouristSpot,
} from './types';

/**
 * Connected Kerala Open World Layout (All 14 Districts)
 * World Coordinates:
 *   X: -340 (West: Arabian Sea Coast & Beaches)  ..  0 (Central Highways & Towns)  .. +340 (East: Western Ghats Highlands & Dams)
 *   Z: -640 (North: Kasaragod & Malabar)          ..  0 (Central Hub: Thrissur / Starter Village)  .. +640 (South: Thiruvananthapuram)
 *
 * Continuous Connected Road Grid (ZERO dead ends):
 *   - NH-66 Coastal Highway (x = -140, z = -560..+560)
 *   - MC Road Central Spine (x = 0, z = -560..+560)
 *   - High Range Mountain Highway (x = +140, z = -560..+560)
 *   - 7 East-West Cross-District Highways at z = -560, -370, -185, 0, +185, +370, +560 (connecting x = -140 to +140)
 *   - Every district sits directly along this closed highway loop with roundabouts at key junctions.
 */

export const KERALA_DISTRICTS: DistrictSpec[] = [
  {
    id: 'thiruvananthapuram',
    name: 'Thiruvananthapuram',
    malayalamTag: 'Capital · Beaches & Heritage',
    region: 'South Kerala',
    biome: 'coastal',
    cx: -70,
    cz: 560,
    minX: -340,
    maxX: 340,
    minZ: 470,
    maxZ: 660,
    accentColor: '#d97706',
    tagline: 'Capital coast with Kovalam lighthouse, Varkala red cliffs, Ponmudi hills & temple heritage.',
    spots: [
      { id: 'spot_kovalam', districtId: 'thiruvananthapuram', name: 'Kovalam Lighthouse Beach', kind: 'beach', x: -205, z: 585, description: 'Crescent palm beach crowned by the red-and-white Vizhinjam lighthouse.' },
      { id: 'spot_varkala', districtId: 'thiruvananthapuram', name: 'Varkala Cliff', kind: 'beach', x: -200, z: 505, description: 'Dramatic red laterite cliff overlooking the turquoise Arabian Sea.' },
      { id: 'spot_ponmudi', districtId: 'thiruvananthapuram', name: 'Ponmudi Hill Station', kind: 'hill', x: 195, z: 550, description: 'Winding misty mountain road and golden valley viewpoint.' },
      { id: 'spot_padmanabha', districtId: 'thiruvananthapuram', name: 'Padmanabhaswamy Temple Surroundings', kind: 'temple', x: -55, z: 545, description: 'Historic granite temple gopuram, sacred pond, and heritage streets.' },
    ],
  },
  {
    id: 'kollam',
    name: 'Kollam',
    malayalamTag: 'Lakes · Cliffs & Waterfalls',
    region: 'South Kerala',
    biome: 'backwater',
    cx: -140,
    cz: 370,
    minX: -340,
    maxX: 0,
    minZ: 280,
    maxZ: 470,
    accentColor: '#0284c7',
    tagline: 'Gateway to Ashtamudi backwaters, Jatayu Earth’s Center rock sculpture, and Palaruvi falls.',
    spots: [
      { id: 'spot_ashtamudi', districtId: 'kollam', name: 'Ashtamudi Lake', kind: 'backwater', x: -190, z: 380, description: 'Eight-armed palm-lined lagoon with wooden kettuvallam cruises.' },
      { id: 'spot_jatayu', districtId: 'kollam', name: "Jatayu Earth's Center", kind: 'heritage', x: -45, z: 400, description: 'Monumental hilltop rock-park and giant eagle sculpture.' },
      { id: 'spot_palaruvi', districtId: 'kollam', name: 'Palaruvi Waterfalls', kind: 'waterfall', x: -25, z: 330, description: 'Stream of milk cascading down mossy granite cliffs.' },
      { id: 'spot_munroe', districtId: 'kollam', name: 'Munroe Island', kind: 'backwater', x: -175, z: 325, description: 'Lush mangrove canals and tranquil village canoe paths.' },
    ],
  },
  {
    id: 'pathanamthitta',
    name: 'Pathanamthitta',
    malayalamTag: 'Forests · Rivers & Heritage',
    region: 'South Kerala',
    biome: 'forest',
    cx: 140,
    cz: 370,
    minX: 0,
    maxX: 340,
    minZ: 280,
    maxZ: 470,
    accentColor: '#15803d',
    tagline: 'Emerald forest heartland featuring Gavi eco-trails, Aranmula river heritage, and Konni.',
    spots: [
      { id: 'spot_gavi', districtId: 'pathanamthitta', name: 'Gavi Eco-Forest & Jeep Trail', kind: 'wildlife', x: 215, z: 385, description: 'Off-road 4x4 forest track through misty cardamom valleys.' },
      { id: 'spot_perunthenaruvi', districtId: 'pathanamthitta', name: 'Perunthenaruvi Waterfalls', kind: 'waterfall', x: 175, z: 335, description: 'Wide rocky cascade along the Pamba river valley.' },
      { id: 'spot_aranmula', districtId: 'pathanamthitta', name: 'Aranmula Heritage Village', kind: 'heritage', x: 65, z: 355, description: 'Snake-boat river ghat and traditional bronze mirror artisans.' },
      { id: 'spot_konni', districtId: 'pathanamthitta', name: 'Konni Forest Sanctuary', kind: 'wildlife', x: 120, z: 410, description: 'Timber forest reserve and serene riverside picnic grounds.' },
    ],
  },
  {
    id: 'alappuzha',
    name: 'Alappuzha',
    malayalamTag: 'Venice of the East · Houseboats',
    region: 'Central Kerala',
    biome: 'backwater',
    cx: -140,
    cz: 185,
    minX: -340,
    maxX: -50,
    minZ: 95,
    maxZ: 280,
    accentColor: '#0f766e',
    tagline: 'World-famous houseboat backwaters, Marari golden beach, and Kuttanad below-sea-level paddies.',
    spots: [
      { id: 'spot_alappuzha_bw', districtId: 'alappuzha', name: 'Alappuzha Backwaters & Houseboat Jetty', kind: 'harbour', x: -185, z: 185, description: 'Board full walk-in Kerala Houseboats and cruise the shimmering canals.' },
      { id: 'spot_marari', districtId: 'alappuzha', name: 'Marari Beach', kind: 'beach', x: -230, z: 145, description: 'Quiet fisherman coastline lined with swaying coconut groves.' },
      { id: 'spot_kuttanad', districtId: 'alappuzha', name: 'Kuttanad Rice Bowl', kind: 'backwater', x: -105, z: 215, description: 'Endless emerald paddy fields bordered by backwater bunds.' },
      { id: 'spot_houseboat_hub', districtId: 'alappuzha', name: 'Houseboat Tourism Lagoon', kind: 'backwater', x: -175, z: 235, description: 'Anchored houseboats, floating spice stalls, and sunset decks.' },
    ],
  },
  {
    id: 'kottayam',
    name: 'Kottayam',
    malayalamTag: 'Lakes · Meadows & Hills',
    region: 'Central Kerala',
    biome: 'backwater',
    cx: 25,
    cz: 185,
    minX: -50,
    maxX: 110,
    minZ: 95,
    maxZ: 280,
    accentColor: '#059669',
    tagline: 'Vembanad bird sanctuaries, Kumarakom resorts, and Vagamon rolling pine meadows.',
    spots: [
      { id: 'spot_kumarakom', districtId: 'kottayam', name: 'Kumarakom Backwater Village', kind: 'backwater', x: -20, z: 165, description: 'Tranquil waterside cottages, boardwalks, and lotus sanctuaries.' },
      { id: 'spot_vembanad', districtId: 'kottayam', name: 'Vembanad Lake Overlook', kind: 'backwater', x: -32, z: 215, description: 'Kerala’s largest lake with ferry jetties and birdwatching towers.' },
      { id: 'spot_ilaveezha', districtId: 'kottayam', name: 'Ilaveezhapoonchira Valley', kind: 'hill', x: 62, z: 160, description: 'High-altitude windy meadow encircled by three emerald peaks.' },
      { id: 'spot_vagamon', districtId: 'kottayam', name: 'Vagamon Meadows & Glass Skywalk', kind: 'glass_bridge', x: 118, z: 225, description: 'Pine forests, rolling green hills, and the famous cantilevered glass skywalk.' },
    ],
  },
  {
    id: 'idukki',
    name: 'Idukki',
    malayalamTag: 'High Ranges · Tea Hills & Dams',
    region: 'High Ranges',
    biome: 'highland',
    cx: 205,
    cz: 145,
    minX: 110,
    maxX: 340,
    minZ: 45,
    maxZ: 280,
    accentColor: '#16a34a',
    tagline: 'Munnar tea estates, Idukki Arch Dam, Thekkady wildlife, Meesapulimala, and mountain glass bridge.',
    spots: [
      { id: 'spot_munnar', districtId: 'idukki', name: 'Munnar Tea Plantations & Glass Bridge', kind: 'glass_bridge', x: 210, z: 105, description: 'Terraced tea slopes, misty mountain roads, and scenic mountain glass bridge.' },
      { id: 'spot_thekkady', districtId: 'idukki', name: 'Thekkady Periyar Reserve', kind: 'wildlife', x: 215, z: 230, description: 'Spice forest trails, boat lake, and wilderness camping.' },
      { id: 'spot_idukki_dam', districtId: 'idukki', name: 'Idukki Arch Dam', kind: 'dam', x: 165, z: 165, description: 'Monumental curved concrete arch dam spanning two mountain cliffs.' },
      { id: 'spot_ramakkalmedu', districtId: 'idukki', name: 'Ramakkalmedu Wind Viewpoint', kind: 'hill', x: 265, z: 195, description: 'Breezy hilltop viewpoint overlooking dramatic green ridges.' },
      { id: 'spot_meesapulimala', districtId: 'idukki', name: 'Meesapulimala 4x4 Jeep Peak', kind: 'hill', x: 270, z: 120, description: 'Rugged rocky off-road mountain track up to cloud-kissed summit.' },
    ],
  },
  {
    id: 'ernakulam',
    name: 'Ernakulam',
    malayalamTag: 'Harbour · Marine Drive & Heritage',
    region: 'Central Kerala',
    biome: 'coastal',
    cx: -145,
    cz: 0,
    minX: -340,
    maxX: -75,
    minZ: -95,
    maxZ: 95,
    accentColor: '#2563eb',
    tagline: 'Fort Kochi Chinese fishing nets, Marine Drive promenade, passenger ships, Cherai Beach & Hill Palace.',
    spots: [
      { id: 'spot_fort_kochi', districtId: 'ernakulam', name: 'Fort Kochi & Harbour Ship Terminal', kind: 'harbour', x: -205, z: 15, description: 'Iconic cantilevered fishing nets, colonial lanes, and walk-in passenger cruise ship.' },
      { id: 'spot_marine_drive', districtId: 'ernakulam', name: 'Marine Drive Waterfront Park', kind: 'park', x: -170, z: -26, description: 'Rainbow footbridge, palm-lined promenade, benches, and sunset fountains.' },
      { id: 'spot_cherai', districtId: 'ernakulam', name: 'Cherai Beach', kind: 'beach', x: -230, z: -65, description: 'Golden coastal road between calm backwaters and crashing waves.' },
      { id: 'spot_bhoothathankettu', districtId: 'ernakulam', name: 'Bhoothathankettu Dam & Forest', kind: 'dam', x: -95, z: -62, description: 'Scenic forested river barrage and hanging footbridge.' },
      { id: 'spot_hill_palace', districtId: 'ernakulam', name: 'Tripunithura Hill Palace Park', kind: 'heritage', x: -115, z: 45, description: 'Royal heritage palace museum surrounded by deer parks and gardens.' },
    ],
  },
  {
    id: 'thrissur',
    name: 'Thrissur',
    malayalamTag: 'Cultural Capital · Nadverse Hub',
    region: 'Central Kerala',
    biome: 'heritage',
    cx: 0,
    cz: 0,
    minX: -75,
    maxX: 110,
    minZ: -95,
    maxZ: 95,
    accentColor: '#d4a24c',
    tagline: 'Home of your Nalukettu village, Thrissur Pooram Ground, Athirappilly Falls, Vazhachal & Snehatheeram.',
    spots: [
      { id: 'spot_pooram', districtId: 'thrissur', name: 'Thrissur Pooram Ground (Nadverse Square)', kind: 'heritage', x: 0, z: 0, description: 'Vibrant cultural festival square with banyan tree, shops, and starter houses.' },
      { id: 'spot_athirappilly', districtId: 'thrissur', name: 'Athirappilly Waterfalls', kind: 'waterfall', x: -80, z: -82, description: 'Thundering misty rainforest falls framed by mossy Western Ghats rocks.' },
      { id: 'spot_vazhachal', districtId: 'thrissur', name: 'Vazhachal Forest Gardens', kind: 'park', x: 62, z: -72, description: 'Riverside botanical sanctuary, shaded walkways, and sacred grove.' },
      { id: 'spot_snehatheeram', districtId: 'thrissur', name: 'Snehatheeram Beach Park', kind: 'park', x: -64, z: 68, description: 'Family park with fountain, lawns, and shaded picnic benches.' },
    ],
  },
  {
    id: 'palakkad',
    name: 'Palakkad',
    malayalamTag: 'Granary · Forts & Silent Valley',
    region: 'High Ranges',
    biome: 'highland',
    cx: 205,
    cz: -45,
    minX: 110,
    maxX: 340,
    minZ: -165,
    maxZ: 45,
    accentColor: '#ca8a04',
    tagline: 'Palakkad granite fort, Malampuzha Dam & gardens, Nelliyampathy hills, and Silent Valley rainforest.',
    spots: [
      { id: 'spot_palakkad_fort', districtId: 'palakkad', name: 'Palakkad Heritage Fort', kind: 'fort', x: 168, z: -25, description: 'Moated granite stone fortress with watchtowers and ramparts.' },
      { id: 'spot_malampuzha', districtId: 'palakkad', name: 'Malampuzha Dam & Botanical Park', kind: 'dam', x: 205, z: -75, description: 'Scenic reservoir, suspension bridge, fountains, and rose gardens.' },
      { id: 'spot_nelliyampathy', districtId: 'palakkad', name: 'Nelliyampathy Hill Viewpoint', kind: 'hill', x: 255, z: 12, description: 'Orange orchards, hairpin mountain bends, and 4x4 estate trails.' },
      { id: 'spot_silent_valley', districtId: 'palakkad', name: 'Silent Valley Rainforest', kind: 'wildlife', x: 255, z: -130, description: 'Untouched tropical evergreen canopy and wooden viewing tower.' },
    ],
  },
  {
    id: 'malappuram',
    name: 'Malappuram',
    malayalamTag: 'Teak Forests · Hills & Sanctuary',
    region: 'North Malabar',
    biome: 'forest',
    cx: 20,
    cz: -185,
    minX: -95,
    maxX: 135,
    minZ: -280,
    maxZ: -95,
    accentColor: '#166534',
    tagline: 'Kottakkunnu hilltop park, Nilambur Teak Museum, Kadalundi bird sanctuary, and Adyanpara waterfalls.',
    spots: [
      { id: 'spot_kottakkunnu', districtId: 'malappuram', name: 'Kottakkunnu Hilltop Park', kind: 'park', x: 34, z: -158, description: 'Scenic hillside park with open amphitheatre, lawns, and valley views.' },
      { id: 'spot_nilambur', districtId: 'malappuram', name: 'Nilambur Teak Museum & Canopy', kind: 'heritage', x: 118, z: -195, description: 'World’s oldest teak plantation with hanging forest walkway.' },
      { id: 'spot_kadalundi', districtId: 'malappuram', name: 'Kadalundi Bird Sanctuary', kind: 'wildlife', x: -75, z: -170, description: 'Estuary islands teeming with migratory coastal birds.' },
      { id: 'spot_adyanpara', districtId: 'malappuram', name: 'Adyanpara Waterfalls', kind: 'waterfall', x: 118, z: -240, description: 'Multi-tiered forest waterfall tumbling across smooth granite slabs.' },
    ],
  },
  {
    id: 'kozhikode',
    name: 'Kozhikode',
    malayalamTag: 'Spice Coast · Beypore Port',
    region: 'North Malabar',
    biome: 'coastal',
    cx: -145,
    cz: -245,
    minX: -340,
    maxX: -95,
    minZ: -340,
    maxZ: -95,
    accentColor: '#ea580c',
    tagline: 'Historic spice-trade coast with Kozhikode Beach, Kappad, Beypore wooden ship port, and Thusharagiri.',
    spots: [
      { id: 'spot_kozhikode_beach', districtId: 'kozhikode', name: 'Kozhikode Sunset Beach', kind: 'beach', x: -215, z: -230, description: 'Iconic old sea piers, beachfront snack stalls, and golden surf.' },
      { id: 'spot_kappad', districtId: 'kozhikode', name: 'Kappad Heritage Beach', kind: 'beach', x: -225, z: -305, description: 'Rocky historic landing shore framed by swaying palms.' },
      { id: 'spot_beypore', districtId: 'kozhikode', name: 'Beypore Uru Port & Harbour', kind: 'harbour', x: -195, z: -165, description: 'Traditional Malabar dhow shipyards and stone breakwater jetty.' },
      { id: 'spot_thusharagiri', districtId: 'kozhikode', name: 'Thusharagiri Mist Waterfalls', kind: 'waterfall', x: -115, z: -295, description: 'Snow-spray waterfall canyon with forest trekking bridges.' },
    ],
  },
  {
    id: 'wayanad',
    name: 'Wayanad',
    malayalamTag: 'Misty Peaks · Caves & Glass Bridge',
    region: 'High Ranges',
    biome: 'highland',
    cx: 195,
    cz: -295,
    minX: 110,
    maxX: 340,
    minZ: -440,
    maxZ: -165,
    accentColor: '#15803d',
    tagline: 'Banasura Sagar Dam, Edakkal Caves, Pookode Lake, Chembra Peak, Soochipara Falls & 900 Kandi Glass Bridge.',
    spots: [
      { id: 'spot_banasura', districtId: 'wayanad', name: 'Banasura Sagar Dam', kind: 'dam', x: 175, z: -360, description: 'India’s largest earthen dam dotted with emerald reservoir islands.' },
      { id: 'spot_edakkal', districtId: 'wayanad', name: 'Edakkal Ancient Caves', kind: 'cave', x: 245, z: -265, description: 'Natural cliff-cleft caves holding ancient hilltop stone carvings.' },
      { id: 'spot_pookode', districtId: 'wayanad', name: 'Pookode Freshwater Lake', kind: 'backwater', x: 155, z: -235, description: 'Highland forest lake with pedal boats and shaded walking trails.' },
      { id: 'spot_chembra', districtId: 'wayanad', name: 'Chembra Peak & Glass Bridge', kind: 'glass_bridge', x: 235, z: -335, description: 'High-altitude glass sky-bridge overlooking Wayanad’s misty green gorges.' },
      { id: 'spot_soochipara', districtId: 'wayanad', name: 'Soochipara Waterfalls', kind: 'waterfall', x: 265, z: -205, description: 'Three-tiered needle-rock cascade surrounded by dense rainforest.' },
    ],
  },
  {
    id: 'kannur',
    name: 'Kannur',
    malayalamTag: 'Drive-In Beach · Forts & Hills',
    region: 'North Malabar',
    biome: 'coastal',
    cx: -75,
    cz: -405,
    minX: -340,
    maxX: 110,
    minZ: -480,
    maxZ: -340,
    accentColor: '#b91c1c',
    tagline: 'Muzhappilangad Drive-in Beach, St. Angelo Fort, Payyambalam Beach, and Paithalmala hill station.',
    spots: [
      { id: 'spot_muzhappilangad', districtId: 'kannur', name: 'Muzhappilangad Drive-in Beach', kind: 'beach', x: -215, z: -375, description: 'Drive your car or bike right along Asia’s longest firm-sand beach!' },
      { id: 'spot_st_angelo', districtId: 'kannur', name: 'St. Angelo Coastal Fort', kind: 'fort', x: -175, z: -435, description: 'Triangular sea-facing laterite bastion with ocean ramparts.' },
      { id: 'spot_payyambalam', districtId: 'kannur', name: 'Payyambalam Beach Park', kind: 'beach', x: -220, z: -455, description: 'Breezy golden sands with landscaped seaside sculpture park.' },
      { id: 'spot_paithalmala', districtId: 'kannur', name: 'Paithalmala Hill Trail', kind: 'hill', x: 65, z: -435, description: 'High Malabar grassland ridge with observation tower and 4x4 track.' },
    ],
  },
  {
    id: 'kasaragod',
    name: 'Kasaragod',
    malayalamTag: 'Northern Crown · Bekal Fort',
    region: 'North Malabar',
    biome: 'coastal',
    cx: -25,
    cz: -560,
    minX: -340,
    maxX: 340,
    minZ: -660,
    maxZ: -480,
    accentColor: '#9333ea',
    tagline: 'Majestic Bekal Sea Fort, Ranipuram misty hills, Valiyaparamba backwaters & Ananthapura Lake Temple.',
    spots: [
      { id: 'spot_bekal', districtId: 'kasaragod', name: 'Bekal Sea Fort', kind: 'fort', x: -195, z: -560, description: 'Kerala’s largest keyhole-shaped laterite sea fort towering above waves.' },
      { id: 'spot_ranipuram', districtId: 'kasaragod', name: 'Ranipuram Hills', kind: 'hill', x: 185, z: -555, description: 'Shola forest peaks, camping meadows, and rugged mountain roads.' },
      { id: 'spot_valiyaparamba', districtId: 'kasaragod', name: 'Valiyaparamba Backwaters', kind: 'backwater', x: -165, z: -505, description: 'Serene northern backwater islands fed by four rivers.' },
      { id: 'spot_ananthapura', districtId: 'kasaragod', name: 'Ananthapura Lake Temple', kind: 'temple', x: 35, z: -585, description: 'Unique Kerala shrine resting peacefully in the center of a lotus lake.' },
    ],
  },
];

export const ALL_TOURIST_SPOTS: TouristSpot[] = KERALA_DISTRICTS.flatMap((d) => d.spots);

/**
 * Fully Enterable Hospitals distributed across Kerala districts
 * (Reception, corridors, doctor's rooms, emergency rooms, patient beds, medical pharmacy, ambulance parking)
 */
export const KERALA_HOSPITALS: HospitalFacility[] = [
  { id: 'hosp_thrissur', name: 'Taluk Community Hospital (Thrissur Hub)', districtId: 'thrissur', x: 48, z: 54, doorOpen: false },
  { id: 'hosp_tvm', name: 'Thiruvananthapuram Medical College Hospital', districtId: 'thiruvananthapuram', x: -102, z: 530, doorOpen: false },
  { id: 'hosp_kochi', name: 'Ernakulam General Hospital', districtId: 'ernakulam', x: -112, z: -18, doorOpen: false },
  { id: 'hosp_kozhikode', name: 'Kozhikode Malabar Hospital', districtId: 'kozhikode', x: -112, z: -215, doorOpen: false },
  { id: 'hosp_kannur', name: 'Kannur District Hospital', districtId: 'kannur', x: -105, z: -400, doorOpen: false },
];

/**
 * Working Petrol Stations across Kerala highways (with 3D pump islands, petrol hose, convenience shop & service bay)
 */
export const KERALA_PETROL_STATIONS: PetrolStationSpec[] = [
  { id: 'petrol_thrissur', name: 'Bharat Petrol Pump (Nadverse Hub)', districtId: 'thrissur', x: 48, z: -46 },
  { id: 'petrol_tvm', name: 'Kovalam Highway Fuel & Service Station', districtId: 'thiruvananthapuram', x: -120, z: 540 },
  { id: 'petrol_alappuzha', name: 'NH-66 Alappuzha Petrol & Pitstop', districtId: 'alappuzha', x: -120, z: 165 },
  { id: 'petrol_idukki', name: 'High Range Munnar Fuel & 4x4 Service', districtId: 'idukki', x: 158, z: 132 },
  { id: 'petrol_kozhikode', name: 'Malabar Express Fuel Station', districtId: 'kozhikode', x: -120, z: -255 },
  { id: 'petrol_kasaragod', name: 'Bekal Coastal Fuel & Mart', districtId: 'kasaragod', x: -120, z: -540 },
];

/**
 * Harbours & Walkable Ships / Houseboats
 */
export const KERALA_HARBOURS: HarbourSpec[] = [
  { id: 'harbour_alappuzha', name: 'Alappuzha Houseboat Station', districtId: 'alappuzha', x: -200, z: 192, vesselType: 'houseboat', vesselName: 'Punnamada Royal Houseboat' },
  { id: 'harbour_kochi', name: 'Fort Kochi Passenger Ship Terminal', districtId: 'ernakulam', x: -216, z: 12, vesselType: 'ship', vesselName: 'MV Sagar Rani Passenger Ship' },
  { id: 'harbour_beypore', name: 'Beypore Fishing & Uru Port', districtId: 'kozhikode', x: -208, z: -170, vesselType: 'fishing_boat', vesselName: 'Malabar Heritage Fishing Boat' },
  { id: 'harbour_ashtamudi', name: 'Ashtamudi Tourist Boat Jetty', districtId: 'kollam', x: -206, z: 378, vesselType: 'tourist_boat', vesselName: 'Ashtamudi Backwater Cruiser' },
];

/**
 * Accessible Mountain Glass Bridges, Suspension Bridges & Skywalks
 */
export const KERALA_GLASS_BRIDGES: GlassBridgeSpec[] = [
  { id: 'bridge_munnar_glass', name: 'Munnar Mountain Glass Bridge', districtId: 'idukki', x: 214, z: 108, deckY: 16.5, length: 34, kind: 'glass_bridge' },
  { id: 'bridge_wayanad_glass', name: 'Wayanad 900 Kandi Glass Bridge', districtId: 'wayanad', x: 232, z: -332, deckY: 17.0, length: 36, kind: 'glass_bridge' },
  { id: 'bridge_vagamon_skywalk', name: 'Vagamon Cantilever Glass Skywalk', districtId: 'kottayam', x: 118, z: 222, deckY: 11.5, length: 24, kind: 'skywalk' },
  { id: 'bridge_malampuzha_susp', name: 'Malampuzha Hanging Suspension Bridge', districtId: 'palakkad', x: 202, z: -68, deckY: 5.5, length: 28, kind: 'suspension_bridge' },
];

/**
 * Continuous Connected Kerala Highway Network (Zero dead ends!)
 * All vertical spines run from z = -560 to z = +560; all horizontal cross-roads connect x = -140 to x = +140.
 */
export const HIGHWAY_Z_BANDS = [-560, -370, -185, 0, 185, 370, 560] as const;
export const HIGHWAY_X_SPINES = [-140, 0, 140] as const;

export const KERALA_ROUNDABOUTS: Array<{ id: string; x: number; z: number; label: string }> = [
  { id: 'rb_thrissur', x: 0, z: 0, label: 'Thrissur Swaraj Round' },
  { id: 'rb_kochi', x: -140, z: 0, label: 'Edappally Kochi Roundabout' },
  { id: 'rb_alappuzha', x: -140, z: 185, label: 'Alappuzha NH-66 Junction' },
  { id: 'rb_kottayam', x: 0, z: 185, label: 'Kottayam MC Roundabout' },
  { id: 'rb_idukki', x: 140, z: 185, label: 'High Range Munnar Junction' },
  { id: 'rb_malappuram', x: 0, z: -185, label: 'Malappuram Bypass Circle' },
  { id: 'rb_kozhikode', x: -140, z: -185, label: 'Kozhikode Thondayad Circle' },
  { id: 'rb_kannur', x: -140, z: -370, label: 'Kannur Caltex Roundabout' },
  { id: 'rb_wayanad', x: 140, z: -370, label: 'Wayanad Kalpetta Circle' },
  { id: 'rb_tvm', x: 0, z: 560, label: 'Thiruvananthapuram Statue Junction' },
];

export const KERALA_TUNNELS: Array<{ id: string; x: number; z: number; rotY: number; length: number; name: string }> = [
  { id: 'tunnel_kuthiran', x: 60, z: 0, rotY: Math.PI / 2, length: 22, name: 'Kuthiran Twin Mountain Tunnel' },
  { id: 'tunnel_munnar', x: 140, z: 92, rotY: 0, length: 28, name: 'Idukki High-Range Rock Tunnel' },
  { id: 'tunnel_wayanad', x: 140, z: -278, rotY: 0, length: 28, name: 'Thamarassery Ghat Tunnel' },
];

export function getDistrictAt(x: number, z: number): DistrictSpec {
  for (const d of KERALA_DISTRICTS) {
    if (x >= d.minX && x <= d.maxX && z >= d.minZ && z <= d.maxZ) {
      return d;
    }
  }
  // Fallback to nearest district center
  let best = KERALA_DISTRICTS[7]; // Thrissur
  let bestD2 = Infinity;
  for (const d of KERALA_DISTRICTS) {
    const d2 = (d.cx - x) ** 2 + (d.cz - z) ** 2;
    if (d2 < bestD2) {
      bestD2 = d2;
      best = d;
    }
  }
  return best;
}
