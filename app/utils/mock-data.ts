import { RegionDemographics } from './demand-engine';

export interface CropListing {
  id: string;
  farmerName: string;
  cropName: string;
  quantityTons: number;
  pricePerTon: number; // 0 means donation
  harvestDate: string;
  location: string;
  regionId: string;
  status: 'available' | 'claimed' | 'delivered';
  claimedBy?: string;
  phone: string;
}

export interface FoodBank {
  id: string;
  name: string;
  regionId: string;
  beneficiariesCount: number;
  contactPerson: string;
  urgentlyNeededCrops: string[];
}

export interface LogisticsRoute {
  id: string;
  listingId: string;
  cropName: string;
  quantityTons: number;
  fromLocation: string;
  toLocation: string;
  status: 'pending_pickup' | 'in_transit' | 'delivered';
  volunteerName?: string;
}

export const initialRegions: RegionDemographics[] = [
  {
    id: 'region-1',
    name: 'Metro East (Urban Food Desert)',
    population: 145000,
    povertyRate: 32,
    dominantDiet: 'balanced',
    scarcityIndex: 78,
  },
  {
    id: 'region-2',
    name: 'South Valley (Rural Agricultural Hub)',
    population: 45000,
    povertyRate: 18,
    dominantDiet: 'grain-heavy',
    scarcityIndex: 25,
  },
  {
    id: 'region-3',
    name: 'North Haven (Suburban Core)',
    population: 210000,
    povertyRate: 11,
    dominantDiet: 'vegetable-heavy',
    scarcityIndex: 14,
  },
  {
    id: 'region-4',
    name: 'Riverdale (Industrial Town)',
    population: 85000,
    povertyRate: 24,
    dominantDiet: 'balanced',
    scarcityIndex: 56,
  },
];

// Existing base production mapping to calculate baseline deficits
export const initialRegionProduction: Record<string, Record<string, number>> = {
  'region-1': { Wheat: 8000, Rice: 6000, Potatoes: 4000, Tomatoes: 2000, Beans: 1000, Corn: 4000 },
  'region-2': { Wheat: 15000, Rice: 12000, Potatoes: 9000, Tomatoes: 5000, Beans: 3500, Corn: 11000 },
  'region-3': { Wheat: 14000, Rice: 11000, Potatoes: 9500, Tomatoes: 6500, Beans: 3000, Corn: 9000 },
  'region-4': { Wheat: 4500, Rice: 3800, Potatoes: 2200, Tomatoes: 1100, Beans: 800, Corn: 3200 },
};

export const initialListings: CropListing[] = [
  {
    id: 'listing-1',
    farmerName: 'Arthur Miller',
    cropName: 'Potatoes',
    quantityTons: 12,
    pricePerTon: 0, // Donation
    harvestDate: '2026-06-28',
    location: 'Miller Family Farms, South Valley',
    regionId: 'region-2',
    status: 'available',
    phone: '+1 (555) 123-4567',
  },
  {
    id: 'listing-2',
    farmerName: 'Sarah Jenkins',
    cropName: 'Wheat',
    quantityTons: 35,
    pricePerTon: 120, // Discounted sale
    harvestDate: '2026-06-25',
    location: 'Jenkins Grain Co., South Valley',
    regionId: 'region-2',
    status: 'available',
    phone: '+1 (555) 987-6543',
  },
  {
    id: 'listing-3',
    farmerName: 'Elena Rostova',
    cropName: 'Tomatoes',
    quantityTons: 5,
    pricePerTon: 0, // Donation
    harvestDate: '2026-06-26',
    location: 'Greenhouse Oasis, North Haven',
    regionId: 'region-3',
    status: 'available',
    phone: '+1 (555) 456-7890',
  },
  {
    id: 'listing-4',
    farmerName: 'Marcus Vance',
    cropName: 'Beans',
    quantityTons: 8,
    pricePerTon: 80,
    harvestDate: '2026-07-02',
    location: 'Vance Organic Legumes, Riverdale',
    regionId: 'region-4',
    status: 'claimed',
    claimedBy: 'Metro Food Pantry',
    phone: '+1 (555) 321-7654',
  },
];

export const initialFoodBanks: FoodBank[] = [
  {
    id: 'bank-1',
    name: 'Metro Food Pantry',
    regionId: 'region-1',
    beneficiariesCount: 12000,
    contactPerson: 'Director David Chen',
    urgentlyNeededCrops: ['Potatoes', 'Tomatoes', 'Beans'],
  },
  {
    id: 'bank-2',
    name: 'Riverdale Soup Kitchen',
    regionId: 'region-4',
    beneficiariesCount: 4500,
    contactPerson: 'Maria Rodriguez',
    urgentlyNeededCrops: ['Wheat', 'Potatoes', 'Corn'],
  },
  {
    id: 'bank-3',
    name: 'Hope Community Center',
    regionId: 'region-1',
    beneficiariesCount: 7500,
    contactPerson: 'Pastor John Davis',
    urgentlyNeededCrops: ['Rice', 'Tomatoes', 'Beans'],
  },
];

export const initialLogistics: LogisticsRoute[] = [
  {
    id: 'route-1',
    listingId: 'listing-4',
    cropName: 'Beans',
    quantityTons: 8,
    fromLocation: 'Vance Organic Legumes, Riverdale',
    toLocation: 'Metro Food Pantry, Metro East',
    status: 'in_transit',
    volunteerName: 'Greenshift Transport (Freight Partner)',
  },
];
