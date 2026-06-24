export interface RegionDemographics {
  id: string;
  name: string;
  population: number;
  povertyRate: number; // percentage (0 - 100)
  dominantDiet: 'balanced' | 'grain-heavy' | 'vegetable-heavy';
  scarcityIndex: number; // 0 - 100 (percentage of food-insecure individuals)
}

export interface CropDemand {
  cropName: string;
  annualDemandTons: number;
  currentProductionTons: number;
  deficitTons: number;
  urgencyScore: number; // 0 - 100 based on deficit and population needs
  recommendedcultivationTons: number;
}

export const CROP_TYPES = [
  { name: 'Wheat', baseConsumptionKgPerCapita: 75, category: 'grain' },
  { name: 'Rice', baseConsumptionKgPerCapita: 65, category: 'grain' },
  { name: 'Potatoes', baseConsumptionKgPerCapita: 40, category: 'tuber' },
  { name: 'Tomatoes', baseConsumptionKgPerCapita: 25, category: 'vegetable' },
  { name: 'Beans', baseConsumptionKgPerCapita: 18, category: 'legume' },
  { name: 'Corn', baseConsumptionKgPerCapita: 50, category: 'grain' },
];

export function calculateDemand(region: RegionDemographics, existingProduction: Record<string, number> = {}): CropDemand[] {
  return CROP_TYPES.map((crop) => {
    let dietMultiplier = 1.0;
    if (region.dominantDiet === 'grain-heavy' && crop.category === 'grain') {
      dietMultiplier = 1.3;
    } else if (region.dominantDiet === 'vegetable-heavy' && (crop.category === 'vegetable' || crop.category === 'tuber')) {
      dietMultiplier = 1.4;
    } else if (region.dominantDiet === 'grain-heavy' && crop.category === 'vegetable') {
      dietMultiplier = 0.7;
    }

    // Base demand: Population * consumption per capita * diet multiplier / 1000 (convert kg to tons)
    const baseDemand = (region.population * crop.baseConsumptionKgPerCapita * dietMultiplier) / 1000;
    
    // Add additional demand factor for poverty/scarcity (under-served groups requiring food bank assistance)
    const scarcityMultiplier = 1 + (region.povertyRate / 100) * 0.2;
    const annualDemandTons = Math.round(baseDemand * scarcityMultiplier);

    const currentProductionTons = existingProduction[crop.name] || Math.round(annualDemandTons * (0.65 + Math.random() * 0.45)); // random initial coverage
    const deficitTons = Math.max(0, annualDemandTons - currentProductionTons);
    
    // Urgency is higher if poverty rate is high and there's a big deficit relative to demand
    const deficitRatio = annualDemandTons > 0 ? deficitTons / annualDemandTons : 0;
    const urgencyScore = Math.round(Math.min(100, (deficitRatio * 60) + (region.scarcityIndex * 0.4)));

    // Recommendation cultivation
    const recommendedcultivationTons = Math.round(deficitTons * 1.1);

    return {
      cropName: crop.name,
      annualDemandTons,
      currentProductionTons,
      deficitTons,
      urgencyScore,
      recommendedcultivationTons,
    };
  });
}
