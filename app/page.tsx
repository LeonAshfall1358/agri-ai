'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { calculateDemand, RegionDemographics, CropDemand, CROP_TYPES } from './utils/demand-engine';
import {
  initialRegions,
  initialListings,
  initialFoodBanks,
  initialLogistics,
  initialRegionProduction,
  CropListing,
  FoodBank,
  LogisticsRoute,
} from './utils/mock-data';

export default function Home() {
  // Application State
  const [regions, setRegions] = useState<RegionDemographics[]>(initialRegions);
  const [listings, setListings] = useState<CropListing[]>(initialListings);
  const [foodBanks, setFoodBanks] = useState<FoodBank[]>(initialFoodBanks);
  const [logistics, setLogistics] = useState<LogisticsRoute[]>(initialLogistics);
  const [regionProduction, setRegionProduction] = useState<Record<string, Record<string, number>>>(initialRegionProduction);

  // UI Tabs: 'farmer' | 'foodbank' | 'logistics' | 'simulator'
  const [activeTab, setActiveTab] = useState<'farmer' | 'foodbank' | 'logistics' | 'simulator'>('farmer');

  // Selected Region for farmer advice
  const [selectedRegionId, setSelectedRegionId] = useState<string>(regions[0]?.id || 'region-1');

  // New Listing Form State
  const [newListing, setNewListing] = useState({
    farmerName: '',
    cropName: 'Potatoes',
    quantityTons: 5,
    pricePerTon: 0,
    harvestDate: '',
    location: '',
    phone: '',
  });

  // Cultivation Planner Input State
  const [plannedCrop, setPlannedCrop] = useState<string>('Potatoes');
  const [plannedYield, setPlannedYield] = useState<number>(10);

  // New Food Bank Form State
  const [newFoodBank, setNewFoodBank] = useState({
    name: '',
    regionId: regions[0]?.id || 'region-1',
    beneficiariesCount: 1000,
    contactPerson: '',
    urgentlyNeededCrops: [] as string[],
  });

  // Fetch initial data from the database
  const refreshData = async () => {
    try {
      const res = await fetch('/api/data');
      const data = await res.json();
      if (data.error) {
        console.error('API Error:', data.error);
        return;
      }
      if (data.regions) setRegions(data.regions);
      if (data.listings) setListings(data.listings);
      if (data.foodBanks) setFoodBanks(data.foodBanks);
      if (data.logistics) setLogistics(data.logistics);
      if (data.regionProduction) setRegionProduction(data.regionProduction);
    } catch (err) {
      console.error('Failed to load data from AWS Database:', err);
    }
  };

  useEffect(() => {
    refreshData();
  }, []);

  // Calculate dynamic active stats
  const stats = useMemo(() => {
    const totalRescued = listings
      .filter((l) => l.status === 'claimed' || l.status === 'delivered')
      .reduce((sum, l) => sum + l.quantityTons, 0);

    const activeDeliveries = logistics.filter((r) => r.status !== 'delivered').length;

    const totalBeneficiaries = foodBanks.reduce((sum, fb) => sum + fb.beneficiariesCount, 0);

    return {
      totalRescued,
      activeDeliveries,
      totalBeneficiaries,
    };
  }, [listings, logistics, foodBanks]);

  // Selected Region demographics & calculated demand data
  const currentRegion = useMemo(() => {
    return regions.find((r) => r.id === selectedRegionId) || regions[0] || initialRegions[0];
  }, [regions, selectedRegionId]);

  const demandData = useMemo(() => {
    const prod = regionProduction[currentRegion.id] || {};
    return calculateDemand(currentRegion, prod);
  }, [currentRegion, regionProduction]);

  // Advisor logic for planned crop cultivation
  const cultivationAdvice = useMemo(() => {
    const match = demandData.find((d) => d.cropName === plannedCrop);
    if (!match) return null;

    const deficit = match.deficitTons;
    const surplusRisk = match.annualDemandTons * 0.15; // 15% over-production margin

    if (deficit <= 0) {
      return {
        status: 'high-risk',
        color: 'text-rose-600 bg-rose-50 border-rose-200 dark:bg-rose-950/20 dark:border-rose-900/30 dark:text-rose-400',
        message: `High risk of surplus! Current local production of ${plannedCrop} (${match.currentProductionTons} tons) already meets or exceeds local demand (${match.annualDemandTons} tons). Cultivating another ${plannedYield} tons may lead to crop wastage.`,
        suggestion: `Consider shifting your efforts to Beans or Potatoes which currently have high deficits in ${currentRegion.name}.`,
      };
    } else if (plannedYield > deficit + surplusRisk) {
      return {
        status: 'warning',
        color: 'text-amber-600 bg-amber-50 border-amber-200 dark:bg-amber-950/20 dark:border-amber-900/30 dark:text-amber-400',
        message: `Potential Surplus Alert. Planning to grow ${plannedYield} tons exceeds the immediate local deficit of ${deficit} tons.`,
        suggestion: `We recommend scaling back to ${Math.round(deficit)} tons, or partnering with Metro Food Pantry to pre-allocate your surplus for direct food-security donation.`,
      };
    } else {
      return {
        status: 'optimal',
        color: 'text-emerald-700 bg-emerald-50 border-emerald-200 dark:bg-emerald-950/20 dark:border-emerald-900/30 dark:text-emerald-400',
        message: `Optimal Choice! Local demand is short by ${Math.round(deficit)} tons. Your planned ${plannedYield} tons fits perfectly within the security margin.`,
        suggestion: `Cultivating this will directly reduce local food insecurity. You can list any excess in the marketplace below once harvested.`,
      };
    }
  }, [plannedCrop, plannedYield, demandData, currentRegion]);

  // Handlers
  const handleAddListing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newListing.farmerName || !newListing.location || !newListing.harvestDate) {
      alert('Please fill out all farmer details and harvest dates.');
      return;
    }

    try {
      const res = await fetch('/api/listings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...newListing,
          regionId: selectedRegionId,
        }),
      });

      if (!res.ok) throw new Error('Network response error');

      setNewListing({
        farmerName: '',
        cropName: 'Potatoes',
        quantityTons: 5,
        pricePerTon: 0,
        harvestDate: '',
        location: '',
        phone: '',
      });
      alert('Surplus crop successfully registered in marketplace!');
      refreshData();
    } catch (err) {
      console.error(err);
      alert('Failed to register surplus crop in AWS Database.');
    }
  };

  const handleClaimListing = async (listingId: string, foodBankId: string) => {
    try {
      const res = await fetch('/api/listings/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ listingId, foodBankId }),
      });

      if (!res.ok) throw new Error('Network response error');

      alert('Success! Listing claimed. Route added to Logistics board.');
      refreshData();
    } catch (err) {
      console.error(err);
      alert('Failed to claim listing.');
    }
  };

  const handleVolunteerRoute = async (routeId: string, name: string) => {
    if (!name) return;
    try {
      const res = await fetch('/api/logistics/volunteer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ routeId, volunteerName: name }),
      });

      if (!res.ok) throw new Error('Network response error');

      refreshData();
    } catch (err) {
      console.error(err);
      alert('Failed to update route.');
    }
  };

  const handleAddFoodBank = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFoodBank.name || !newFoodBank.contactPerson) {
      alert('Please fill out organization details.');
      return;
    }

    try {
      const res = await fetch('/api/foodbanks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newFoodBank),
      });

      if (!res.ok) throw new Error('Network response error');

      setNewFoodBank({
        name: '',
        regionId: regions[0]?.id || 'region-1',
        beneficiariesCount: 1000,
        contactPerson: '',
        urgentlyNeededCrops: [],
      });
      alert('Food Bank registration complete!');
      refreshData();
    } catch (err) {
      console.error(err);
      alert('Failed to register food bank.');
    }
  };

  const handleUpdateRegion = async (id: string, field: keyof RegionDemographics, val: any) => {
    // Optimistic update
    setRegions((prev) =>
      prev.map((r) => {
        if (r.id === id) {
          const updated = { ...r, [field]: val };
          return updated;
        }
        return r;
      })
    );

    try {
      await fetch('/api/regions/demographics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, field, val }),
      });
    } catch (err) {
      console.error('Failed to save demographic changes:', err);
    }
  };

  const handleUpdateRegionProduction = async (regionId: string, cropName: string, val: number) => {
    // Optimistic update
    setRegionProduction((prev) => ({
      ...prev,
      [regionId]: {
        ...(prev[regionId] || {}),
        [cropName]: val,
      },
    }));

    try {
      await fetch('/api/regions/production', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ regionId, cropName, val }),
      });
    } catch (err) {
      console.error('Failed to save production changes:', err);
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-gradient-to-b from-stone-50 via-emerald-50/20 to-stone-100 text-stone-900 font-sans antialiased dark:from-zinc-950 dark:via-emerald-950/5 dark:to-zinc-900 dark:text-zinc-100 transition-colors duration-300">
      
      {/* Top Header / Branding */}
      <header className="sticky top-0 z-30 w-full border-b border-stone-200/80 bg-white/70 backdrop-blur-md dark:border-zinc-800/80 dark:bg-zinc-950/70 transition-all">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-md shadow-emerald-500/20 dark:bg-emerald-500">
              <span className="text-xl font-bold">🌾</span>
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-emerald-800 dark:text-emerald-400">AgriLink AI</h1>
              <p className="text-xs text-stone-500 dark:text-zinc-400 font-medium">Smart Surplus & Demand Network</p>
            </div>
          </div>
          
          <nav className="flex space-x-1 rounded-xl bg-stone-100 p-1 dark:bg-zinc-800">
            <button
              onClick={() => setActiveTab('farmer')}
              className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-all ${
                activeTab === 'farmer'
                  ? 'bg-white text-emerald-800 shadow-sm dark:bg-zinc-700 dark:text-emerald-400'
                  : 'text-stone-600 hover:text-stone-900 dark:text-zinc-400 dark:hover:text-zinc-200'
              }`}
            >
              👩‍🌾 Farmer Advisor
            </button>
            <button
              onClick={() => setActiveTab('foodbank')}
              className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-all ${
                activeTab === 'foodbank'
                  ? 'bg-white text-emerald-800 shadow-sm dark:bg-zinc-700 dark:text-emerald-400'
                  : 'text-stone-600 hover:text-stone-900 dark:text-zinc-400 dark:hover:text-zinc-200'
              }`}
            >
              🏢 Claims Hub
            </button>
            <button
              onClick={() => setActiveTab('logistics')}
              className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-all ${
                activeTab === 'logistics'
                  ? 'bg-white text-emerald-800 shadow-sm dark:bg-zinc-700 dark:text-emerald-400'
                  : 'text-stone-600 hover:text-stone-900 dark:text-zinc-400 dark:hover:text-zinc-200'
              }`}
            >
              🚚 Logistics Board
            </button>
            <button
              onClick={() => setActiveTab('simulator')}
              className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-all ${
                activeTab === 'simulator'
                  ? 'bg-white text-emerald-800 shadow-sm dark:bg-zinc-700 dark:text-emerald-400'
                  : 'text-stone-600 hover:text-stone-900 dark:text-zinc-400 dark:hover:text-zinc-200'
              }`}
            >
              ⚙️ Simulator
            </button>
          </nav>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 mx-auto w-full max-w-7xl px-6 py-8">
        
        {/* Core Stats Overview */}
        <section className="grid grid-cols-1 gap-6 sm:grid-cols-3 mb-8">
          <div className="relative overflow-hidden rounded-2xl border border-stone-200/80 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/30 dark:text-emerald-400">
                <span className="text-2xl">⚡</span>
              </div>
              <div>
                <p className="text-sm font-medium text-stone-500 dark:text-zinc-400">Total Crop Surplus Rescued</p>
                <h3 className="text-3xl font-extrabold text-stone-900 dark:text-white mt-1">
                  {stats.totalRescued} <span className="text-lg font-medium text-emerald-600">Tons</span>
                </h3>
              </div>
            </div>
            <div className="absolute bottom-0 left-0 right-0 h-1 bg-emerald-500" />
          </div>

          <div className="relative overflow-hidden rounded-2xl border border-stone-200/80 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-950/30 dark:text-sky-400">
                <span className="text-2xl">❤️</span>
              </div>
              <div>
                <p className="text-sm font-medium text-stone-500 dark:text-zinc-400">People Fed & Supported</p>
                <h3 className="text-3xl font-extrabold text-stone-900 dark:text-white mt-1">
                  {stats.totalBeneficiaries.toLocaleString()}
                </h3>
              </div>
            </div>
            <div className="absolute bottom-0 left-0 right-0 h-1 bg-sky-500" />
          </div>

          <div className="relative overflow-hidden rounded-2xl border border-stone-200/80 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/30 dark:text-amber-400">
                <span className="text-2xl">🛣️</span>
              </div>
              <div>
                <p className="text-sm font-medium text-stone-500 dark:text-zinc-400">Active Rescue Transports</p>
                <h3 className="text-3xl font-extrabold text-stone-900 dark:text-white mt-1">
                  {stats.activeDeliveries} <span className="text-sm font-normal text-amber-600">In Route</span>
                </h3>
              </div>
            </div>
            <div className="absolute bottom-0 left-0 right-0 h-1 bg-amber-500" />
          </div>
        </section>

        {/* TAB 1: FARMER VIEW */}
        {activeTab === 'farmer' && (
          <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-300">
            
            {/* Header info & Region Selection */}
            <div className="rounded-2xl border border-stone-200 bg-white/50 p-6 backdrop-blur-sm dark:border-zinc-800 dark:bg-zinc-900/50">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-bold text-stone-900 dark:text-white">AI Crop Demand Advisor</h2>
                  <p className="text-sm text-stone-500 dark:text-zinc-400 mt-1">
                    Select a target community to retrieve real-time demographics and optimal cultivation advice.
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <label className="text-sm font-semibold text-stone-600 dark:text-zinc-300 whitespace-nowrap">Target Area:</label>
                  <select
                    value={selectedRegionId}
                    onChange={(e) => setSelectedRegionId(e.target.value)}
                    className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm shadow-sm focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 dark:border-zinc-700 dark:bg-zinc-800"
                  >
                    {regions.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Stats of selected region */}
              <div className="grid grid-cols-2 gap-4 mt-6 md:grid-cols-4 border-t border-stone-200/80 pt-6 dark:border-zinc-800">
                <div>
                  <span className="text-xs font-semibold text-stone-400 dark:text-zinc-500 uppercase">Population</span>
                  <p className="text-lg font-bold mt-0.5">{currentRegion.population.toLocaleString()}</p>
                </div>
                <div>
                  <span className="text-xs font-semibold text-stone-400 dark:text-zinc-500 uppercase">Poverty Index</span>
                  <p className="text-lg font-bold mt-0.5">{currentRegion.povertyRate}%</p>
                </div>
                <div>
                  <span className="text-xs font-semibold text-stone-400 dark:text-zinc-500 uppercase">Dietary Profile</span>
                  <p className="text-lg font-bold mt-0.5 capitalize">{currentRegion.dominantDiet} Diet</p>
                </div>
                <div>
                  <span className="text-xs font-semibold text-stone-400 dark:text-zinc-500 uppercase">Scarcity Index</span>
                  <p className="text-lg font-bold mt-0.5 text-rose-600 dark:text-rose-400">
                    {currentRegion.scarcityIndex}/100
                  </p>
                </div>
              </div>
            </div>

            {/* AI Crop Demand Breakdown cards */}
            <div>
              <h3 className="text-lg font-bold text-stone-900 dark:text-white mb-4 flex items-center gap-2">
                <span>🤖</span> AI Demand Calculations for {currentRegion.name}
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {demandData.map((crop) => {
                  const urgent = crop.urgencyScore > 60;
                  return (
                    <div
                      key={crop.cropName}
                      className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm hover:shadow-md transition-all dark:border-zinc-800 dark:bg-zinc-900 relative"
                    >
                      {urgent && (
                        <span className="absolute top-4 right-4 bg-rose-100 text-rose-800 dark:bg-rose-950/30 dark:text-rose-400 text-[10px] font-bold px-2 py-0.5 rounded-full">
                          URGENT DEFICIT
                        </span>
                      )}
                      <h4 className="text-lg font-bold text-stone-900 dark:text-white">{crop.cropName}</h4>
                      <div className="space-y-2 mt-4 text-sm">
                        <div className="flex justify-between">
                          <span className="text-stone-500 dark:text-zinc-400">Local Demand:</span>
                          <span className="font-bold">{crop.annualDemandTons} tons</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-stone-500 dark:text-zinc-400">Current Yields:</span>
                          <span className="font-medium text-stone-700 dark:text-zinc-300">{crop.currentProductionTons} tons</span>
                        </div>
                        <div className="flex justify-between border-t border-stone-100 pt-2 dark:border-zinc-800">
                          <span className="font-medium text-stone-800 dark:text-zinc-200">Current Deficit:</span>
                          <span className={`font-bold ${crop.deficitTons > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600'}`}>
                            {crop.deficitTons} tons
                          </span>
                        </div>
                      </div>

                      {/* Progress Bar of urgency */}
                      <div className="mt-4">
                        <div className="flex justify-between text-[11px] text-stone-400 mb-1">
                          <span>Urgency Level</span>
                          <span>{crop.urgencyScore}%</span>
                        </div>
                        <div className="h-1.5 w-full bg-stone-100 rounded-full overflow-hidden dark:bg-zinc-800">
                          <div
                            className={`h-full rounded-full ${urgent ? 'bg-rose-500' : 'bg-emerald-500'}`}
                            style={{ width: `${crop.urgencyScore}%` }}
                          />
                        </div>
                      </div>

                      {/* Recommend cultivation */}
                      <div className="mt-4 bg-emerald-50/50 dark:bg-emerald-950/10 border border-emerald-100 dark:border-emerald-900/30 rounded-lg p-3 text-xs">
                        <span className="font-semibold text-emerald-800 dark:text-emerald-400 block mb-0.5">Advice for Planting:</span>
                        Target <span className="font-bold text-emerald-700 dark:text-emerald-400">{crop.recommendedcultivationTons} tons</span> to capture unsatisfied local demand.
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Cultivation Planning Checker */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
                <h3 className="text-lg font-bold text-stone-900 dark:text-white mb-2">⚖️ Cultivation Planner</h3>
                <p className="text-xs text-stone-500 dark:text-zinc-400 mb-6">
                  Input your planned crop type and output tons below. Our AI advisor calculates whether this planting configuration risks surplus wastage or fills a critical security need.
                </p>

                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-semibold text-stone-700 dark:text-zinc-300 mb-1.5">Crop to Cultivate</label>
                    <select
                      value={plannedCrop}
                      onChange={(e) => setPlannedCrop(e.target.value)}
                      className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm shadow-sm focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 dark:border-zinc-700 dark:bg-zinc-800"
                    >
                      {CROP_TYPES.map((c) => (
                        <option key={c.name} value={c.name}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-stone-700 dark:text-zinc-300 mb-1.5">Planned Yield (Tons)</label>
                    <input
                      type="number"
                      value={plannedYield}
                      onChange={(e) => setPlannedYield(Math.max(1, Number(e.target.value)))}
                      className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm shadow-sm focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 dark:border-zinc-700 dark:bg-zinc-800"
                    />
                  </div>
                </div>

                {/* Output advisory widget */}
                {cultivationAdvice && (
                  <div className={`mt-6 border rounded-xl p-4 transition-all duration-300 ${cultivationAdvice.color}`}>
                    <p className="text-sm font-bold flex items-center gap-2 mb-1.5">
                      <span>{cultivationAdvice.status === 'optimal' ? '✅' : cultivationAdvice.status === 'warning' ? '⚠️' : '🚨'}</span>
                      {cultivationAdvice.message}
                    </p>
                    <p className="text-xs leading-relaxed">{cultivationAdvice.suggestion}</p>
                  </div>
                )}
              </div>

              {/* List Surplus Crop Form */}
              <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
                <h3 className="text-lg font-bold text-stone-900 dark:text-white mb-2">📋 Register Upcoming Crop Surplus</h3>
                <p className="text-xs text-stone-500 dark:text-zinc-400 mb-6">
                  Are you facing unsold surplus crops? Register them here. Local food banks and rescue groups can view and claim them instantly for direct distribution.
                </p>

                <form onSubmit={handleAddListing} className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-stone-600 dark:text-zinc-400 mb-1">Your Name</label>
                      <input
                        type="text"
                        placeholder="Arthur Miller"
                        required
                        value={newListing.farmerName}
                        onChange={(e) => setNewListing({ ...newListing, farmerName: e.target.value })}
                        className="w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs shadow-sm focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 dark:border-zinc-700 dark:bg-zinc-800"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-600 dark:text-zinc-400 mb-1">Contact Phone</label>
                      <input
                        type="text"
                        placeholder="+1 (555) 123-4567"
                        value={newListing.phone}
                        onChange={(e) => setNewListing({ ...newListing, phone: e.target.value })}
                        className="w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs shadow-sm focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 dark:border-zinc-700 dark:bg-zinc-800"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-stone-600 dark:text-zinc-400 mb-1">Crop Type</label>
                      <select
                        value={newListing.cropName}
                        onChange={(e) => setNewListing({ ...newListing, cropName: e.target.value })}
                        className="w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs shadow-sm focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 dark:border-zinc-700 dark:bg-zinc-800"
                      >
                        {CROP_TYPES.map((c) => (
                          <option key={c.name} value={c.name}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-stone-600 dark:text-zinc-400 mb-1">Quantity (Tons)</label>
                      <input
                        type="number"
                        min="1"
                        required
                        value={newListing.quantityTons}
                        onChange={(e) => setNewListing({ ...newListing, quantityTons: Math.max(1, Number(e.target.value)) })}
                        className="w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs shadow-sm focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 dark:border-zinc-700 dark:bg-zinc-800"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-stone-600 dark:text-zinc-400 mb-1">Price per Ton ($)</label>
                      <input
                        type="number"
                        min="0"
                        placeholder="0 (Donation)"
                        value={newListing.pricePerTon}
                        onChange={(e) => setNewListing({ ...newListing, pricePerTon: Number(e.target.value) })}
                        className="w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs shadow-sm focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 dark:border-zinc-700 dark:bg-zinc-800"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-stone-600 dark:text-zinc-400 mb-1">Pickup Farm Address</label>
                    <input
                      type="text"
                      placeholder="Miller Family Farms, South Valley"
                      required
                      value={newListing.location}
                      onChange={(e) => setNewListing({ ...newListing, location: e.target.value })}
                      className="w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs shadow-sm focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 dark:border-zinc-700 dark:bg-zinc-800"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-stone-600 dark:text-zinc-400 mb-1">Expected Harvest Date</label>
                    <input
                      type="date"
                      required
                      value={newListing.harvestDate}
                      onChange={(e) => setNewListing({ ...newListing, harvestDate: e.target.value })}
                      className="w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs shadow-sm focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 dark:border-zinc-700 dark:bg-zinc-800"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white shadow-md shadow-emerald-500/20 hover:bg-emerald-700 transition-all cursor-pointer"
                  >
                    Submit Surplus Listing
                  </button>
                </form>
              </div>
            </div>

          </div>
        )}

        {/* TAB 2: FOOD BANK / CLAIMS HUB VIEW */}
        {activeTab === 'foodbank' && (
          <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-300">
            
            {/* Claim board description */}
            <div className="rounded-2xl border border-stone-200 bg-white/50 p-6 backdrop-blur-sm dark:border-zinc-800 dark:bg-zinc-900/50">
              <h2 className="text-2xl font-bold text-stone-900 dark:text-white">Community & Food Bank Claims Hub</h2>
              <p className="text-sm text-stone-500 dark:text-zinc-400 mt-1">
                Direct distribution dashboard. Food banks can view local farmer crop surpluses, match against their current deficits, and claim food lots to schedule immediate rescue transit.
              </p>
            </div>

            {/* List of crop surpluses */}
            <div>
              <h3 className="text-lg font-bold text-stone-900 dark:text-white mb-4">🌾 Active Farmer Surplus Listings</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {listings.map((item) => {
                  const region = regions.find((r) => r.id === item.regionId);
                  const isClaimed = item.status !== 'available';
                  return (
                    <div
                      key={item.id}
                      className={`rounded-2xl border p-6 bg-white shadow-sm dark:bg-zinc-900 transition-all ${
                        isClaimed
                          ? 'border-stone-200/50 bg-stone-50/50 dark:border-zinc-800/50 dark:bg-zinc-900/30 opacity-75'
                          : 'border-stone-200 hover:shadow-md dark:border-zinc-800'
                      }`}
                    >
                      <div className="flex justify-between items-start">
                        <div>
                          <span className={`inline-block text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                            item.pricePerTon === 0
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-400'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-950/30 dark:text-amber-400'
                          }`}>
                            {item.pricePerTon === 0 ? 'DONATION' : `$${item.pricePerTon} / Ton`}
                          </span>
                          <h4 className="text-xl font-bold text-stone-900 dark:text-white mt-2">
                            {item.quantityTons} Tons of {item.cropName}
                          </h4>
                          <p className="text-xs text-stone-500 dark:text-zinc-400 mt-1">Farmer: {item.farmerName}</p>
                        </div>
                        <span className={`text-xs font-semibold px-2.5 py-1 rounded-lg ${
                          item.status === 'available'
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20'
                            : 'bg-stone-100 text-stone-600 dark:bg-zinc-800 dark:text-zinc-400'
                        }`}>
                          {item.status === 'available' ? 'Available' : `Claimed by ${item.claimedBy}`}
                        </span>
                      </div>

                      <div className="mt-4 grid grid-cols-2 gap-4 text-xs border-t border-stone-100 pt-4 dark:border-zinc-800">
                        <div>
                          <span className="font-semibold text-stone-400 dark:text-zinc-500 uppercase">Farm Location</span>
                          <p className="mt-0.5 font-medium">{item.location}</p>
                        </div>
                        <div>
                          <span className="font-semibold text-stone-400 dark:text-zinc-500 uppercase">Expected Harvest</span>
                          <p className="mt-0.5 font-medium">{item.harvestDate}</p>
                        </div>
                      </div>

                      {/* Claim Selector Form */}
                      {!isClaimed && (
                        <div className="mt-6 flex gap-2 border-t border-stone-100 pt-4 dark:border-zinc-800">
                          <select
                            id={`claim-select-${item.id}`}
                            defaultValue={foodBanks[0]?.id || ''}
                            className="flex-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs shadow-sm focus:border-emerald-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-800"
                          >
                            {foodBanks.map((fb) => (
                              <option key={fb.id} value={fb.id}>
                                {fb.name} ({regions.find((r) => r.id === fb.regionId)?.name})
                              </option>
                            ))}
                          </select>
                          <button
                            onClick={() => {
                              const selectEl = document.getElementById(`claim-select-${item.id}`) as HTMLSelectElement;
                              handleClaimListing(item.id, selectEl.value);
                            }}
                            className="rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 transition-all cursor-pointer"
                          >
                            Claim Food Lot
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Food Bank deficit registry list & Register New Food Bank form */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              
              {/* Deficit registry list */}
              <div className="md:col-span-2 rounded-2xl border border-stone-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
                <h3 className="text-lg font-bold text-stone-900 dark:text-white mb-2">🏢 Active Community Centers & Food Banks</h3>
                <p className="text-xs text-stone-500 dark:text-zinc-400 mb-6">
                  List of local charities and public pantries participating in the AgriLink network.
                </p>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-stone-200 dark:border-zinc-800 text-stone-400 uppercase font-semibold">
                        <th className="pb-3">Organization</th>
                        <th className="pb-3">Region</th>
                        <th className="pb-3">Weekly Support</th>
                        <th className="pb-3">Needed Crops</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100 dark:divide-zinc-800">
                      {foodBanks.map((fb) => (
                        <tr key={fb.id} className="hover:bg-stone-50/50 dark:hover:bg-zinc-800/30">
                          <td className="py-3 font-semibold text-stone-900 dark:text-white">
                            {fb.name}
                            <span className="block text-[10px] font-normal text-stone-400">Contact: {fb.contactPerson}</span>
                          </td>
                          <td className="py-3">{regions.find((r) => r.id === fb.regionId)?.name}</td>
                          <td className="py-3 font-medium">{fb.beneficiariesCount.toLocaleString()} individuals</td>
                          <td className="py-3">
                            <div className="flex flex-wrap gap-1">
                              {fb.urgentlyNeededCrops.map((c) => (
                                <span key={c} className="bg-rose-50 text-rose-800 dark:bg-rose-950/20 dark:text-rose-400 text-[10px] px-1.5 py-0.5 rounded font-medium">
                                  {c}
                                </span>
                              ))}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Add New Food Bank Form */}
              <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
                <h3 className="text-lg font-bold text-stone-900 dark:text-white mb-2">📋 Register Food Bank</h3>
                <p className="text-xs text-stone-500 dark:text-zinc-400 mb-6">
                  Add a community center or food bank to state current crop shortages.
                </p>

                <form onSubmit={handleAddFoodBank} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-stone-600 dark:text-zinc-400 mb-1">Organization Name</label>
                    <input
                      type="text"
                      placeholder="e.g. South Valley Food Alliance"
                      required
                      value={newFoodBank.name}
                      onChange={(e) => setNewFoodBank({ ...newFoodBank, name: e.target.value })}
                      className="w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs shadow-sm focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 dark:border-zinc-700 dark:bg-zinc-800"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-stone-600 dark:text-zinc-400 mb-1">Target Region</label>
                      <select
                        value={newFoodBank.regionId}
                        onChange={(e) => setNewFoodBank({ ...newFoodBank, regionId: e.target.value })}
                        className="w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs shadow-sm focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 dark:border-zinc-700 dark:bg-zinc-800"
                      >
                        {regions.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-stone-600 dark:text-zinc-400 mb-1">Weekly Beneficiaries</label>
                      <input
                        type="number"
                        min="1"
                        required
                        value={newFoodBank.beneficiariesCount}
                        onChange={(e) => setNewFoodBank({ ...newFoodBank, beneficiariesCount: Math.max(1, Number(e.target.value)) })}
                        className="w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs shadow-sm focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 dark:border-zinc-700 dark:bg-zinc-800"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-stone-600 dark:text-zinc-400 mb-1">Primary Contact Name</label>
                    <input
                      type="text"
                      placeholder="e.g. Maria Teresa"
                      required
                      value={newFoodBank.contactPerson}
                      onChange={(e) => setNewFoodBank({ ...newFoodBank, contactPerson: e.target.value })}
                      className="w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs shadow-sm focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 dark:border-zinc-700 dark:bg-zinc-800"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-stone-600 dark:text-zinc-400 mb-1.5">Needed Crops (comma separated)</label>
                    <input
                      type="text"
                      placeholder="Potatoes, Tomatoes, Beans"
                      onChange={(e) => {
                        const crops = e.target.value.split(',').map((c) => c.trim()).filter((c) => c.length > 0);
                        setNewFoodBank({ ...newFoodBank, urgentlyNeededCrops: crops });
                      }}
                      className="w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs shadow-sm focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 dark:border-zinc-700 dark:bg-zinc-800"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white shadow-md shadow-emerald-500/20 hover:bg-emerald-700 transition-all cursor-pointer"
                  >
                    Register Center
                  </button>
                </form>
              </div>

            </div>

          </div>
        )}

        {/* TAB 3: LOGISTICS / VOLUNTEER VIEW */}
        {activeTab === 'logistics' && (
          <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-300">
            
            {/* Header info */}
            <div className="rounded-2xl border border-stone-200 bg-white/50 p-6 backdrop-blur-sm dark:border-zinc-800 dark:bg-zinc-900/50">
              <h2 className="text-2xl font-bold text-stone-900 dark:text-white">Active Crop Rescue Logistics</h2>
              <p className="text-sm text-stone-500 dark:text-zinc-400 mt-1">
                Coordination hub for logistics partners and independent volunteers. Claim and update routes to transport surplus food securely from farms to local pantries.
              </p>
            </div>

            {/* Logistics route tracker cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {logistics.map((route) => {
                const isDelivered = route.status === 'delivered';
                const isInTransit = route.status === 'in_transit';
                
                return (
                  <div
                    key={route.id}
                    className={`rounded-2xl border p-6 bg-white shadow-sm dark:bg-zinc-900 transition-all ${
                      isDelivered
                        ? 'border-stone-200/50 bg-stone-50/30 opacity-75 dark:border-zinc-800/50 dark:bg-zinc-900/20'
                        : 'border-stone-200 dark:border-zinc-800'
                    }`}
                  >
                    <div className="flex justify-between items-start">
                      <div>
                        <h4 className="text-lg font-bold text-stone-900 dark:text-white">
                          Route: Rescue {route.quantityTons} Tons of {route.cropName}
                        </h4>
                        <p className="text-xs text-stone-500 dark:text-zinc-400 mt-1">Route ID: #{route.id}</p>
                      </div>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        isDelivered
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-400'
                          : isInTransit
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/30 dark:text-amber-400'
                          : 'bg-stone-100 text-stone-800 dark:bg-zinc-800 dark:text-zinc-300'
                      }`}>
                        {route.status.replace('_', ' ').toUpperCase()}
                      </span>
                    </div>

                    <div className="mt-6 flex flex-col md:flex-row md:items-center gap-4 bg-stone-50 dark:bg-zinc-800/50 rounded-xl p-4 text-xs">
                      <div className="flex-1">
                        <span className="font-semibold text-stone-400 dark:text-zinc-500 uppercase block">From (Farm)</span>
                        <p className="font-medium mt-0.5">{route.fromLocation}</p>
                      </div>
                      <span className="hidden md:inline text-stone-300 dark:text-zinc-600">➡️</span>
                      <div className="flex-1">
                        <span className="font-semibold text-stone-400 dark:text-zinc-500 uppercase block">To (Food Bank)</span>
                        <p className="font-medium mt-0.5">{route.toLocation}</p>
                      </div>
                    </div>

                    <div className="mt-6 flex items-center justify-between border-t border-stone-100 pt-4 dark:border-zinc-800">
                      <div className="text-xs">
                        <span className="text-stone-400 dark:text-zinc-500 font-semibold block">Assigned Courier</span>
                        <p className="font-medium text-stone-800 dark:text-zinc-200 mt-0.5">
                          {route.volunteerName || 'Not Assigned Yet'}
                        </p>
                      </div>

                      {/* Volunteer Interaction Form */}
                      {!isDelivered ? (
                        <div className="flex gap-2">
                          {!route.volunteerName && (
                            <input
                              id={`vol-name-${route.id}`}
                              type="text"
                              placeholder="Your Name / Org"
                              className="rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs shadow-sm focus:border-emerald-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-800"
                            />
                          )}
                          <button
                            onClick={() => {
                              const inputEl = document.getElementById(`vol-name-${route.id}`) as HTMLInputElement | null;
                              const driverName = inputEl ? inputEl.value : route.volunteerName || '';
                              if (!driverName) {
                                alert('Please input driver or organization name to claim route.');
                                return;
                              }
                              handleVolunteerRoute(route.id, driverName);
                            }}
                            className="rounded-lg bg-emerald-600 px-3.5 py-1 text-xs font-bold text-white hover:bg-emerald-700 transition-all cursor-pointer"
                          >
                            {isInTransit ? 'Mark as Delivered' : 'Start Transport'}
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                          ✓ Delivery Secured
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

          </div>
        )}

        {/* TAB 4: SIMULATOR / DEMOGRAPHICS CONFIG VIEW */}
        {activeTab === 'simulator' && (
          <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-300">
            
            {/* Header info */}
            <div className="rounded-2xl border border-stone-200 bg-white/50 p-6 backdrop-blur-sm dark:border-zinc-800 dark:bg-zinc-900/50">
              <h2 className="text-2xl font-bold text-stone-900 dark:text-white">Demographics & Local Production Simulator</h2>
              <p className="text-sm text-stone-500 dark:text-zinc-400 mt-1">
                Edit regional profiles to dynamically test the AI forecasting models. Change populations, dietary habits, poverty rates, or existing base crop productions.
              </p>
            </div>

            {/* Regions list and editors */}
            <div className="space-y-6">
              {regions.map((region) => {
                const prod = regionProduction[region.id] || {};
                return (
                  <div key={region.id} className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
                    <h3 className="text-lg font-bold text-stone-900 dark:text-white mb-4 border-b border-stone-100 pb-2 dark:border-zinc-800">
                      {region.name} Configuration
                    </h3>

                    <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
                      <div>
                        <label className="block text-xs font-semibold text-stone-500 dark:text-zinc-400 mb-1">Population Size</label>
                        <input
                          type="number"
                          value={region.population}
                          onChange={(e) => handleUpdateRegion(region.id, 'population', Math.max(1, Number(e.target.value)))}
                          className="w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs shadow-sm focus:border-emerald-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-800"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-stone-500 dark:text-zinc-400 mb-1">Poverty Rate (%)</label>
                        <input
                          type="number"
                          min="0"
                          max="100"
                          value={region.povertyRate}
                          onChange={(e) => handleUpdateRegion(region.id, 'povertyRate', Math.max(0, Math.min(100, Number(e.target.value))))}
                          className="w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs shadow-sm focus:border-emerald-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-800"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-stone-500 dark:text-zinc-400 mb-1">Dietary Focus</label>
                        <select
                          value={region.dominantDiet}
                          onChange={(e) => handleUpdateRegion(region.id, 'dominantDiet', e.target.value as any)}
                          className="w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs shadow-sm focus:border-emerald-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-800"
                        >
                          <option value="balanced">Balanced</option>
                          <option value="grain-heavy">Grain Heavy</option>
                          <option value="vegetable-heavy">Vegetable Heavy</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-stone-500 dark:text-zinc-400 mb-1">Scarcity Index (0-100)</label>
                        <input
                          type="number"
                          min="0"
                          max="100"
                          value={region.scarcityIndex}
                          onChange={(e) => handleUpdateRegion(region.id, 'scarcityIndex', Math.max(0, Math.min(100, Number(e.target.value))))}
                          className="w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs shadow-sm focus:border-emerald-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-800"
                        />
                      </div>
                    </div>

                    {/* Production sliders to alter deficits */}
                    <div>
                      <h4 className="text-xs font-semibold text-stone-600 dark:text-zinc-300 mb-3">Base Crop Production (Tons)</h4>
                      <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
                        {CROP_TYPES.map((crop) => {
                          const currentVal = prod[crop.name] || 0;
                          return (
                            <div key={crop.name} className="bg-stone-50/50 dark:bg-zinc-800/40 p-3 rounded-xl border border-stone-100 dark:border-zinc-800/50 text-center">
                              <span className="text-[10px] font-bold text-stone-500 dark:text-zinc-400 block uppercase">{crop.name}</span>
                              <input
                                type="number"
                                min="0"
                                value={currentVal}
                                onChange={(e) => handleUpdateRegionProduction(region.id, crop.name, Math.max(0, Number(e.target.value)))}
                                className="w-full text-center mt-2 font-bold text-emerald-700 dark:text-emerald-400 bg-transparent focus:outline-none focus:underline"
                              />
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

          </div>
        )}

      </main>

      {/* Footer */}
      <footer className="mt-auto border-t border-stone-200/80 bg-white py-6 dark:border-zinc-800 dark:bg-zinc-950/50">
        <div className="mx-auto max-w-7xl px-6 text-center text-xs text-stone-400 dark:text-zinc-500">
          <p>© 2026 AgriLink AI. Built to maximize crop utilization and ensure absolute local food security.</p>
        </div>
      </footer>

    </div>
  );
}
