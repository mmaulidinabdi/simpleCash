import { useState, useEffect, ChangeEvent, useMemo } from 'react';
import { 
  Calculator, 
  Wallet, 
  Coins, 
  Banknote,
  RotateCcw,
  Sun,
  Moon,
  TrendingUp,
  CheckCircle,
  AlertCircle,
  Target,
  PieChart,
  Edit2,
  Save,
  X,
  Info
} from 'lucide-react';

// Tipe Data
type DenominationType = 'paper' | 'coin';

interface Denomination {
  value: number;
  label: string;
  type: DenominationType;
}

interface AllocationItem {
  label: string;
  count: number;
  total: number;
  type: DenominationType;
  value: number;
}

interface IncomeAllocation {
  value: number;
  label: string;
  count: number;
  total: number;
  type: DenominationType;
}

const DENOMINATIONS: Denomination[] = [
  { value: 100000, label: '100.000', type: 'paper' },
  { value: 50000, label: '50.000', type: 'paper' },
  { value: 20000, label: '20.000', type: 'paper' },
  { value: 10000, label: '10.000', type: 'paper' },
  { value: 5000, label: '5.000', type: 'paper' },
  { value: 2000, label: '2.000', type: 'paper' },
  { value: 1000, label: '1.000', type: 'paper' },
  { value: 500, label: '500', type: 'coin' },
  { value: 200, label: '200', type: 'coin' },
  { value: 100, label: '100', type: 'coin' },
];

const MODAL_TARGET = 300000;

function App() {
  const [counts, setCounts] = useState<Record<number, number>>({});
  const [darkMode, setDarkMode] = useState(false);
  const [editingModal, setEditingModal] = useState<number | null>(null);
  const [modalEditValue, setModalEditValue] = useState<string>('');
  const [manualAllocation, setManualAllocation] = useState<Record<number, number>>({});

  // Hitung total semua uang
  const totalGross = useMemo(() => 
    DENOMINATIONS.reduce((sum, den) => 
      sum + (den.value * (counts[den.value] || 0)), 0
    ), [counts]
  );

  // Hitung total uang kertas saja (1.000 ke atas)
  const totalPaperMoney = useMemo(() => 
    DENOMINATIONS
      .filter(den => den.type === 'paper')
      .reduce((sum, den) => 
        sum + (den.value * (counts[den.value] || 0)), 0
      ), [counts]
  );

  // Hitung total koin saja
  const totalCoinMoney = useMemo(() => 
    DENOMINATIONS
      .filter(den => den.type === 'coin')
      .reduce((sum, den) => 
        sum + (den.value * (counts[den.value] || 0)), 0
      ), [counts]
  );

  // ALGORITMA SEDERHANA: Koin ambil semua, uang kertas cari kombinasi tepat 300.000
  const findOptimalAllocation = useMemo(() => {
    // Jika ada alokasi manual, gunakan itu
    const hasManualAllocation = Object.values(manualAllocation).some(count => count > 0);
    
    if (hasManualAllocation) {
      return calculateManualAllocation();
    }

    return calculateAutomaticAllocation();
    
    // Fungsi untuk alokasi manual
    function calculateManualAllocation() {
      const allocation: AllocationItem[] = [];
      let totalAllocated = 0;

      // Proses semua pecahan (termasuk koin)
      DENOMINATIONS.forEach(den => {
        const manualCount = manualAllocation[den.value] || 0;
        const availableCount = counts[den.value] || 0;
        const actualCount = Math.min(manualCount, availableCount);
        
        if (actualCount > 0) {
          const total = den.value * actualCount;
          allocation.push({
            label: den.label,
            count: actualCount,
            total: total,
            type: den.type,
            value: den.value
          });
          totalAllocated += total;
        }
      });

      // Validasi tidak melebihi 300.000
      if (totalAllocated > MODAL_TARGET) {
        return adjustAllocationToTarget(allocation, totalAllocated);
      }

      const smallMoneyUsed = allocation
        .filter(item => item.type === 'coin' || item.value <= 5000)
        .reduce((sum, item) => sum + item.total, 0);

      return {
        allocation,
        totalAllocated,
        isExact: totalAllocated >= MODAL_TARGET,
        remainingTarget: Math.max(0, MODAL_TARGET - totalAllocated),
        smallMoneyUsed
      };
    }
    
    // Fungsi untuk alokasi otomatis (KOIN AMBIL SEMUA, kertas dicari kombinasi)
    function calculateAutomaticAllocation() {
  // FASE 1: Ambil semua koin (tetap)
  const coinsAllocation = DENOMINATIONS
    .filter(den => den.type === 'coin')
    .map(den => {
      const count = counts[den.value] || 0;
      return {
        label: den.label,
        count: count,
        total: den.value * count,
        type: den.type,
        value: den.value
      };
    })
    .filter(item => item.count > 0);
  
  const totalCoinsTaken = coinsAllocation.reduce((sum, item) => sum + item.total, 0);
  
  // FASE 2: Hitung target untuk uang kertas
  let paperTarget = MODAL_TARGET - totalCoinsTaken;
  
  // Jika koin sudah melebihi 300.000, hanya ambil koin saja
  if (paperTarget <= 0) {
    return {
      allocation: coinsAllocation,
      totalAllocated: totalCoinsTaken,
      isExact: totalCoinsTaken >= MODAL_TARGET,
      remainingTarget: Math.max(0, MODAL_TARGET - totalCoinsTaken),
      smallMoneyUsed: totalCoinsTaken
    };
  }
  
  // FASE 3: ALGORITMA KNAPSACK untuk cari kombinasi uang kertas TEPAT paperTarget
  // Siapkan semua uang kertas yang tersedia
  const availablePapers: Array<{value: number; count: number; label: string}> = [];
  
  DENOMINATIONS
    .filter(den => den.type === 'paper')
    .forEach(den => {
      const count = counts[den.value] || 0;
      if (count > 0) {
        availablePapers.push({
          value: den.value,
          count: count,
          label: den.label
        });
      }
    });
  
  // Gunakan algoritma DP untuk mencari kombinasi yang mendekati target
  const paperAllocation = findExactCombination(availablePapers, paperTarget);
  
  // Gabungkan koin dan uang kertas
  const allocation = [...coinsAllocation, ...paperAllocation];
  const totalAllocated = allocation.reduce((sum, item) => sum + item.total, 0);
  
  const smallMoneyUsed = allocation
    .filter(item => item.type === 'coin' || item.value <= 5000)
    .reduce((sum, item) => sum + item.total, 0);
  
  return {
    allocation: allocation.sort((a, b) => a.value - b.value),
    totalAllocated,
    isExact: totalAllocated >= MODAL_TARGET,
    remainingTarget: Math.max(0, MODAL_TARGET - totalAllocated),
    smallMoneyUsed
  };
}


// Fungsi baru: Algoritma Knapsack untuk mencari kombinasi tepat
function findExactCombination(
  papers: Array<{value: number; count: number; label: string}>,
  target: number
): AllocationItem[] {
  if (target <= 0) return [];
  
  // Buat array dari semua kemungkinan uang kertas
  const allItems: Array<{value: number; label: string}> = [];
  
  papers.forEach(paper => {
    for (let i = 0; i < Math.min(paper.count, 10); i++) { // Batasi maks 10 per pecahan
      allItems.push({
        value: paper.value,
        label: paper.label
      });
    }
  });
  
  // DP array: dp[amount] = kombinasi untuk mencapai amount
  const dp: Array<AllocationItem[] | null> = new Array(target + 1).fill(null);
  dp[0] = []; // 0 bisa dicapai dengan kombinasi kosong
  
  // Iterasi semua item
  for (const item of allItems) {
    // Iterasi dari target ke item.value (mundur untuk menghindari reuse)
    for (let amount = target; amount >= item.value; amount--) {
      if (dp[amount - item.value] !== null) {
        const newCombination = [...(dp[amount - item.value] || [])];
        
        // Cari apakah item ini sudah ada di kombinasi
        const existingIndex = newCombination.findIndex(x => x.value === item.value);
        if (existingIndex >= 0) {
          newCombination[existingIndex].count += 1;
          newCombination[existingIndex].total += item.value;
        } else {
          newCombination.push({
            label: item.label,
            count: 1,
            total: item.value,
            type: 'paper',
            value: item.value
          });
        }
        
        // Update jika lebih dekat ke target
        if (dp[amount] === null || 
            Math.abs(amount - target) < Math.abs(dp[amount]!.reduce((sum, i) => sum + i.total, 0) - target)) {
          dp[amount] = newCombination;
        }
      }
    }
  }
  
  // Cari kombinasi terbaik (yang paling dekat dengan target)
  let bestCombination: AllocationItem[] = [];
  let bestDiff = Infinity;
  
  for (let amount = 0; amount <= target; amount++) {
    if (dp[amount] !== null) {
      const combination = dp[amount]!;
      const total = combination.reduce((sum, item) => sum + item.total, 0);
      const diff = Math.abs(total - target);
      
      if (diff < bestDiff) {
        bestDiff = diff;
        bestCombination = combination;
      }
      
      // Jika menemukan yang exact, langsung return
      if (diff === 0) {
        return combination;
      }
    }
  }
  
  // Jika tidak ada kombinasi yang cukup, ambil yang terdekat
  if (bestCombination.length === 0) {
    // Fallback: ambil dari terkecil
    const fallback = [];
    let remaining = target;
    
    papers.sort((a, b) => a.value - b.value);
    
    for (const paper of papers) {
      if (remaining <= 0) break;
      
      const take = Math.min(paper.count, Math.floor(remaining / paper.value));
      if (take > 0) {
        fallback.push({
          label: paper.label,
          count: take,
          total: take * paper.value,
          type: 'paper',
          value: paper.value
        });
        remaining -= take * paper.value;
      }
    }
    
    return fallback;
  }
  
  return bestCombination;
}
    
    // Fungsi helper untuk menyesuaikan alokasi ke target
    function adjustAllocationToTarget(allocation: AllocationItem[], currentTotal: number) {
      let totalAllocated = currentTotal;
      
      if (totalAllocated > MODAL_TARGET) {
        // Kurangi dari yang terbesar (prioritas kurangi uang kertas besar dulu)
        allocation.sort((a, b) => {
          // Prioritas: 1. Uang kertas besar, 2. Uang kertas kecil, 3. Koin
          if (a.type === 'paper' && b.type === 'coin') return -1;
          if (a.type === 'coin' && b.type === 'paper') return 1;
          return b.value - a.value; // Dari nilai terbesar
        });
        
        let excess = totalAllocated - MODAL_TARGET;
        
        for (let item of allocation) {
          if (excess <= 0) break;
          
          const reduceCount = Math.min(
            item.count,
            Math.ceil(excess / item.value)
          );
          
          if (reduceCount > 0) {
            item.count -= reduceCount;
            item.total -= reduceCount * item.value;
            totalAllocated -= reduceCount * item.value;
            excess -= reduceCount * item.value;
          }
        }
        
        // Hapus item dengan count 0
        allocation = allocation.filter(item => item.count > 0);
      }
      
      const smallMoneyUsed = allocation
        .filter(item => item.type === 'coin' || item.value <= 5000)
        .reduce((sum, item) => sum + item.total, 0);
      
      return {
        allocation: allocation.sort((a, b) => a.value - b.value),
        totalAllocated: Math.min(MODAL_TARGET, totalAllocated),
        isExact: totalAllocated >= MODAL_TARGET,
        remainingTarget: Math.max(0, MODAL_TARGET - totalAllocated),
        smallMoneyUsed
      };
    }
  }, [counts, manualAllocation]);

  const { allocation, totalAllocated, isExact, remainingTarget, smallMoneyUsed } = findOptimalAllocation;
  const netIncome = totalGross - MODAL_TARGET;
  const isExact300K = totalAllocated === MODAL_TARGET;

  // Hitung alokasi pendapatan bersih
  const calculateIncomeAllocation = useMemo((): IncomeAllocation[] => {
    const incomeAllocation: IncomeAllocation[] = [];
    const modalUsedCounts: Record<number, number> = {};
    
    allocation.forEach(item => {
      modalUsedCounts[item.value] = item.count;
    });

    DENOMINATIONS.forEach(den => {
      const totalCount = counts[den.value] || 0;
      const modalCount = modalUsedCounts[den.value] || 0;
      const incomeCount = totalCount - modalCount;
      
      if (incomeCount > 0) {
        incomeAllocation.push({
          value: den.value,
          label: den.label,
          count: incomeCount,
          total: incomeCount * den.value,
          type: den.type
        });
      }
    });

    return incomeAllocation.sort((a, b) => b.value - a.value);
  }, [counts, allocation]);

  const formatIDR = (num: number) => new Intl.NumberFormat('id-ID').format(num);

  const handleInputChange = (value: number, input: string) => {
    const num = input === '' ? 0 : Math.max(0, parseInt(input) || 0);
    setCounts(prev => ({ ...prev, [value]: num }));
  };

  const increment = (value: number) => {
    setCounts(prev => ({ ...prev, [value]: (prev[value] || 0) + 1 }));
  };

  const decrement = (value: number) => {
    setCounts(prev => ({ 
      ...prev, 
      [value]: Math.max(0, (prev[value] || 0) - 1) 
    }));
  };

  const resetAll = () => {
    if (window.confirm('Reset semua input?')) {
      setCounts({});
      setManualAllocation({});
    }
  };

  // Edit alokasi modal
  const handleStartEdit = (item: AllocationItem) => {
    setEditingModal(item.value);
    setModalEditValue(item.count.toString());
  };

  const handleSaveEdit = (value: number) => {
    const newCount = Math.max(0, parseInt(modalEditValue) || 0);
    const totalCount = counts[value] || 0;
    
    if (newCount <= totalCount) {
      setManualAllocation(prev => ({
        ...prev,
        [value]: newCount
      }));
    } else {
      alert(`Tidak bisa lebih dari ${totalCount} lembar yang tersedia!`);
    }
    
    setEditingModal(null);
  };

  const handleCancelEdit = () => {
    setEditingModal(null);
  };

  // Reset manual allocation untuk pecahan tertentu
  const handleResetAllocation = (value: number) => {
    setManualAllocation(prev => {
      const newAlloc = { ...prev };
      delete newAlloc[value];
      return newAlloc;
    });
  };

  const hasManualEdit = Object.values(manualAllocation).some(count => count > 0);

  return (
    <div className={`min-h-screen transition-colors ${darkMode ? 'dark bg-gray-900' : 'bg-gray-50'}`}>
      <div className="max-w-6xl mx-auto p-4 md:p-6">
        
        {/* Header */}
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold text-gray-800 dark:text-white flex items-center gap-2">
              <Target className="text-blue-600 dark:text-blue-400" size={28} />
              <span className="text-blue-600 dark:text-blue-400">KASIR</span> SIMPLE
            </h1>
            <p className="text-gray-500 dark:text-gray-400">Koin ambil semua • Fokus optimasi uang kertas</p>
          </div>
          
          <div className="flex gap-2">
            <button
              onClick={resetAll}
              className="p-3 rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 hover:bg-red-50 dark:hover:bg-red-900/20 text-red-500 transition-all"
              title="Reset All"
            >
              <RotateCcw size={20} />
            </button>
            <button
              onClick={() => setDarkMode(!darkMode)}
              className="p-3 rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 transition-all"
              title="Toggle Theme"
            >
              {darkMode ? <Sun size={20} className="text-yellow-500" /> : <Moon size={20} />}
            </button>
          </div>
        </div>

        {/* Dashboard Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <div className={`p-6 rounded-2xl ${darkMode ? 'bg-gray-800' : 'bg-white'} border ${darkMode ? 'border-gray-700' : 'border-gray-200'}`}>
            <div className="text-2xl font-bold text-gray-800 dark:text-white">
              Rp {formatIDR(totalGross)}
            </div>
            <div className="text-sm text-gray-500 dark:text-gray-400 mt-2">
              <div>Total Uang Kas</div>
              <div className="text-xs mt-1">
                Kertas: Rp {formatIDR(totalPaperMoney)} • Koin: Rp {formatIDR(totalCoinMoney)}
              </div>
            </div>
          </div>

          <div className={`p-6 rounded-2xl ${darkMode ? 'bg-gray-800' : 'bg-white'} border ${darkMode ? 'border-gray-700' : 'border-gray-200'}`}>
            <div className="flex items-center justify-between">
              <div className="text-2xl font-bold text-amber-600 dark:text-amber-400">
                Rp {formatIDR(MODAL_TARGET)}
              </div>
              <div className={`text-xs font-bold px-3 py-1 rounded-full ${
                isExact300K 
                  ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                  : isExact
                  ? 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400'
                  : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
              }`}>
                {isExact300K ? 'TEPAT' : isExact ? 'LEBIH' : 'KURANG'}
              </div>
            </div>
            <div className="text-sm text-gray-500 dark:text-gray-400 mt-2">Target Modal</div>
            <div className="mt-4">
              <div className="flex justify-between text-sm mb-1">
                <span>Tercapai:</span>
                <span className="font-bold">{formatIDR(totalAllocated)}</span>
              </div>
              <div className="h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                <div 
                  className={`h-full ${
                    isExact300K ? 'bg-green-500' :
                    isExact ? 'bg-yellow-500' : 'bg-red-500'
                  } transition-all duration-500`}
                  style={{ width: `${Math.min(100, (totalAllocated / MODAL_TARGET) * 100)}%` }}
                />
              </div>
            </div>
          </div>

          <div className={`p-6 rounded-2xl ${darkMode ? 'bg-gray-800' : 'bg-white'} border ${darkMode ? 'border-gray-700' : 'border-gray-200'}`}>
            <div className={`text-2xl font-bold ${netIncome >= 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
              Rp {formatIDR(netIncome)}
            </div>
            <div className="text-sm text-gray-500 dark:text-gray-400 mt-2">Pendapatan Bersih</div>
            <div className={`mt-4 text-sm font-medium ${netIncome >= 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
              {netIncome >= 0 ? '✅ Profit' : '⚠️ Rugi'}
            </div>
          </div>

          <div className={`p-6 rounded-2xl ${darkMode ? 'bg-gray-800' : 'bg-white'} border ${darkMode ? 'border-gray-700' : 'border-gray-200'}`}>
            <div className="text-2xl font-bold text-purple-600 dark:text-purple-400">
              {Math.round((smallMoneyUsed / MODAL_TARGET) * 100)}%
            </div>
            <div className="text-sm text-gray-500 dark:text-gray-400 mt-2">Recehan untuk Modal</div>
            <div className="text-xs text-gray-500 mt-1">(Koin + Uang Kecil)</div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Input Panel */}
          <div>
            <div className="mb-6">
              <h2 className="text-xl font-bold text-gray-800 dark:text-white mb-4">Input Uang Kas</h2>
              
              <div className="space-y-4">
                {DENOMINATIONS.map((den) => {
                  const count = counts[den.value] || 0;
                  const total = count * den.value;
                  const allocatedItem = allocation.find(item => item.value === den.value);
                  const allocatedCount = allocatedItem?.count || 0;

                  return (
                    <div 
                      key={den.value}
                      className={`p-4 rounded-xl border-2 ${darkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'} ${
                        den.type === 'coin' ? 'border-l-4 border-l-amber-500' : 'border-l-4 border-l-blue-500'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-3">
                          <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${den.type === 'coin' ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400' : 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'}`}>
                            {den.type === 'coin' ? <Coins size={24} /> : <Banknote size={24} />}
                          </div>
                          <div>
                            <div className="font-bold text-lg">{den.label}</div>
                            <div className="text-sm text-gray-500">Rp {formatIDR(den.value)}</div>
                            {den.type === 'coin' && (
                              <div className="text-xs text-amber-600 dark:text-amber-400 mt-1">
                                ⚡ Ambil semua untuk modal
                              </div>
                            )}
                          </div>
                        </div>
                        
                        <div className="text-right">
                          <div className="text-sm text-gray-500 mb-1">
                            {allocatedCount > 0 && (
                              <span className="text-green-600 dark:text-green-400">
                                {allocatedCount} untuk modal
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => decrement(den.value)}
                              className="w-8 h-8 flex items-center justify-center rounded-lg bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 transition-all"
                            >
                              −
                            </button>
                            
                            <input
                              type="number"
                              value={count}
                              onChange={(e) => handleInputChange(den.value, e.target.value)}
                              className="w-20 text-center bg-transparent border-none text-xl font-bold focus:ring-0"
                              placeholder="0"
                            />
                            
                            <button
                              onClick={() => increment(den.value)}
                              className="w-8 h-8 flex items-center justify-center rounded-lg bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 transition-all"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-3 border-t border-gray-100 dark:border-gray-700">
                        <div className="text-sm text-gray-500">Subtotal</div>
                        <div className="font-bold text-lg">Rp {formatIDR(total)}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Info Panel */}
            <div className={`p-4 rounded-xl ${darkMode ? 'bg-blue-900/20 border-blue-800' : 'bg-blue-50 border-blue-200'} border`}>
              <div className="flex items-start gap-3">
                <Info className={`mt-0.5 ${darkMode ? 'text-blue-400' : 'text-blue-600'}`} size={18} />
                <div className="text-sm">
                  <div className="font-bold mb-1">Cara Kerja Sistem:</div>
                  <div className="text-gray-600 dark:text-gray-400">
                    1. <span className="font-bold text-amber-600">Koin ambil semua</span> untuk modal<br/>
                    2. Optimasi <span className="font-bold text-blue-600">uang kertas</span> untuk mencapai 300.000<br/>
                    3. Sisa = pendapatan bersih untuk dicatat
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Alokasi Modal Panel */}
          <div>
            <div className={`p-6 rounded-2xl ${darkMode ? 'bg-gray-800' : 'bg-white'} border ${darkMode ? 'border-gray-700' : 'border-gray-200'} mb-6`}>
              <div className="flex items-center justify-between mb-6">
                <h3 className="font-bold text-gray-800 dark:text-white text-xl flex items-center gap-2">
                  <Wallet size={24} className="text-amber-600 dark:text-amber-400" />
                  Alokasi Modal
                  {hasManualEdit && (
                    <span className="text-xs bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400 px-2 py-1 rounded-full">
                      Manual
                    </span>
                  )}
                </h3>
                <div className={`text-sm font-bold ${
                  isExact300K ? 'text-green-600 dark:text-green-400' :
                  isExact ? 'text-yellow-600 dark:text-yellow-400' :
                  'text-red-600 dark:text-red-400'
                }`}>
                  {isExact300K 
                    ? `✓ TEPAT ${formatIDR(MODAL_TARGET)}`
                    : isExact
                    ? `✓ ${formatIDR(totalAllocated)}`
                    : `✗ KURANG ${formatIDR(remainingTarget)}`
                  }
                </div>
              </div>

              <div className="space-y-4 mb-6 max-h-96 overflow-y-auto pr-2">
                {allocation.length > 0 ? (
                  <>
                    {/* Koin Section */}
                    {allocation.filter(item => item.type === 'coin').length > 0 && (
                      <div className="mb-4">
                        <div className="flex items-center gap-2 mb-3">
                          <Coins size={18} className="text-amber-600 dark:text-amber-400" />
                          <h4 className="font-bold text-gray-700 dark:text-gray-300">Koin (Ambil Semua)</h4>
                        </div>
                        <div className="space-y-2">
                          {allocation
                            .filter(item => item.type === 'coin')
                            .map((item, idx) => (
                              <AllocationItemDisplay 
                                key={idx}
                                item={item}
                                counts={counts}
                                editingModal={editingModal}
                                modalEditValue={modalEditValue}
                                setModalEditValue={setModalEditValue}
                                handleStartEdit={handleStartEdit}
                                handleSaveEdit={handleSaveEdit}
                                handleCancelEdit={handleCancelEdit}
                                handleResetAllocation={handleResetAllocation}
                                manualAllocation={manualAllocation}
                              />
                            ))}
                        </div>
                      </div>
                    )}

                    {/* Uang Kertas Section */}
                    {allocation.filter(item => item.type === 'paper').length > 0 && (
                      <div>
                        <div className="flex items-center gap-2 mb-3">
                          <Banknote size={18} className="text-blue-600 dark:text-blue-400" />
                          <h4 className="font-bold text-gray-700 dark:text-gray-300">Uang Kertas (Dioptimasi)</h4>
                        </div>
                        <div className="space-y-2">
                          {allocation
                            .filter(item => item.type === 'paper')
                            .map((item, idx) => (
                              <AllocationItemDisplay 
                                key={idx}
                                item={item}
                                counts={counts}
                                editingModal={editingModal}
                                modalEditValue={modalEditValue}
                                setModalEditValue={setModalEditValue}
                                handleStartEdit={handleStartEdit}
                                handleSaveEdit={handleSaveEdit}
                                handleCancelEdit={handleCancelEdit}
                                handleResetAllocation={handleResetAllocation}
                                manualAllocation={manualAllocation}
                              />
                            ))}
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="text-center py-8 text-gray-500">
                    Masukkan jumlah uang untuk melihat alokasi modal
                  </div>
                )}
              </div>

              {/* Summary Card */}
              <div className={`p-5 rounded-xl ${
                isExact300K
                  ? 'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800'
                  : isExact
                  ? 'bg-yellow-50 dark:bg-yellow-900/20 border-yellow-200 dark:border-yellow-800'
                  : 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800'
              } border`}>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <div className="text-sm text-gray-500">Total Modal</div>
                    <div className={`text-2xl font-bold ${
                      isExact300K ? 'text-green-600 dark:text-green-400' :
                      isExact ? 'text-yellow-600 dark:text-yellow-400' :
                      'text-red-600 dark:text-red-400'
                    }`}>
                      Rp {formatIDR(totalAllocated)}
                    </div>
                  </div>
                  <div>
                    <div className="text-sm text-gray-500">Recehan Terpakai</div>
                    <div className="text-xl font-bold text-purple-600 dark:text-purple-400">
                      Rp {formatIDR(smallMoneyUsed)}
                    </div>
                  </div>
                </div>
                
                {/* Status Messages */}
                {isExact300K ? (
                  <div className="mt-4 flex items-center gap-2 text-green-600 dark:text-green-400">
                    <CheckCircle size={18} />
                    <span className="text-sm font-medium">✓ Modal terpenuhi tepat Rp 300.000</span>
                  </div>
                ) : isExact ? (
                  <div className="mt-4 flex items-center gap-2 text-yellow-600 dark:text-yellow-400">
                    <AlertCircle size={18} />
                    <span className="text-sm font-medium">
                      ⚠️ Modal Rp {formatIDR(totalAllocated)} (lebih Rp {formatIDR(totalAllocated - MODAL_TARGET)})
                    </span>
                  </div>
                ) : (
                  <div className="mt-4 flex items-center gap-2 text-red-600 dark:text-red-400">
                    <AlertCircle size={18} />
                    <span className="text-sm font-medium">
                      ✗ Kurang Rp {formatIDR(remainingTarget)} untuk modal penuh
                    </span>
                  </div>
                )}
                
                {/* Reset All Manual Button */}
                {hasManualEdit && (
                  <div className="mt-4">
                    <button
                      onClick={() => setManualAllocation({})}
                      className="w-full py-2 text-sm bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 rounded-lg transition-all"
                    >
                      Reset semua edit manual
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Pendapatan Bersih Panel */}
          <div>
            <div className={`p-6 rounded-2xl ${darkMode ? 'bg-gray-800' : 'bg-white'} border ${darkMode ? 'border-gray-700' : 'border-gray-200'} mb-6`}>
              <div className="flex items-center justify-between mb-6">
                <h3 className="font-bold text-gray-800 dark:text-white text-xl flex items-center gap-2">
                  <TrendingUp size={24} className="text-green-600 dark:text-green-400" />
                  Pendapatan Bersih
                </h3>
                <div className={`text-xl font-bold ${netIncome >= 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
                  Rp {formatIDR(netIncome)}
                </div>
              </div>

              <div className="space-y-4 mb-6">
                {calculateIncomeAllocation.length > 0 ? (
                  <div className="space-y-3">
                    <h4 className="font-bold text-gray-700 dark:text-gray-300 mb-2">Detail Per Pecahan:</h4>
                    {calculateIncomeAllocation.map((item, idx) => (
                      <div 
                        key={idx}
                        className={`p-3 rounded-lg ${item.type === 'coin' ? 'bg-amber-50 dark:bg-amber-900/20' : 'bg-blue-50 dark:bg-blue-900/20'} border ${item.type === 'coin' ? 'border-amber-200 dark:border-amber-800' : 'border-blue-200 dark:border-blue-800'}`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${item.type === 'coin' ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400' : 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'}`}>
                              {item.type === 'coin' ? <Coins size={14} /> : <Banknote size={14} />}
                            </div>
                            <div>
                              <div className="font-bold">{item.label}</div>
                              <div className="text-sm text-gray-500">{item.count} lembar</div>
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="font-bold">Rp {formatIDR(item.total)}</div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : netIncome > 0 ? (
                  <div className="text-center py-4 text-gray-500">
                    Semua uang sudah dialokasikan untuk modal
                  </div>
                ) : null}
              </div>

              {/* Format Output untuk Dicatat */}
              {calculateIncomeAllocation.length > 0 && netIncome > 0 && (
                <div className={`p-4 rounded-lg ${darkMode ? 'bg-gray-700/50' : 'bg-gray-50'} border ${darkMode ? 'border-gray-600' : 'border-gray-200'}`}>
                  <h4 className="font-bold text-gray-700 dark:text-gray-300 mb-3">Format Catatan:</h4>
                  <div className="space-y-2">
                    <div className="text-sm font-mono bg-white dark:bg-gray-800 p-3 rounded border border-gray-200 dark:border-gray-700">
                      {calculateIncomeAllocation.map((item, idx) => (
                        <div key={idx} className="flex justify-between py-1">
                          <span>{item.label} =</span>
                          <span>Rp {formatIDR(item.total)}</span>
                        </div>
                      ))}
                      <div className="border-t border-gray-300 dark:border-gray-600 mt-2 pt-2 font-bold">
                        <div className="flex justify-between">
                          <span>TOTAL PENDAPATAN:</span>
                          <span>Rp {formatIDR(netIncome)}</span>
                        </div>
                      </div>
                    </div>
                    <div className="text-xs text-gray-500 text-center mt-2">
                      Salin teks di atas untuk dicatat
                    </div>
                  </div>
                </div>
              )}

              {/* Final Summary */}
              <div className="mt-6 pt-4 border-t border-gray-200 dark:border-gray-700">
                <div className="space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-gray-600 dark:text-gray-400">Total Uang Kas:</span>
                    <span className="font-bold">Rp {formatIDR(totalGross)}</span>
                  </div>
                  
                  <div className="flex justify-between items-center">
                    <div>
                      <span className="text-gray-600 dark:text-gray-400">Modal Besok:</span>
                      <div className="text-sm text-gray-500">(Fixed Rp 300.000)</div>
                    </div>
                    <span className="font-bold text-amber-600 dark:text-amber-400">
                      - Rp {formatIDR(MODAL_TARGET)}
                    </span>
                  </div>
                  
                  <div className="pt-2 border-t border-gray-200 dark:border-gray-700">
                    <div className="flex justify-between items-center">
                      <span className="text-lg font-bold">PENDAPATAN BERSIH:</span>
                      <span className={`text-2xl font-bold ${netIncome >= 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
                        Rp {formatIDR(netIncome)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="mt-8 pt-6 border-t border-gray-200 dark:border-gray-800 text-center text-sm text-gray-500">
          <p>KASIR SIMPLE v8 • Sistem sederhana: Koin ambil semua, optimasi uang kertas untuk modal</p>
          <p className="mt-1">Modal tetap Rp 300.000 • Tidak ada algoritma kompleks • Mudah digunakan</p>
        </div>
      </div>
    </div>
  );
}

// Komponen untuk menampilkan item alokasi
function AllocationItemDisplay({ 
  item, 
  counts, 
  editingModal, 
  modalEditValue, 
  setModalEditValue,
  handleStartEdit,
  handleSaveEdit,
  handleCancelEdit,
  handleResetAllocation,
  manualAllocation
}: any) {
  const totalAvailable = counts[item.value] || 0;
  const manualCount = manualAllocation[item.value];
  const isManual = manualCount !== undefined;
  const isCoin = item.type === 'coin';

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${isCoin ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400' : 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'}`}>
            {isCoin ? <Coins size={18} /> : <Banknote size={18} />}
          </div>
          <div>
            <div className="font-bold">{item.label}</div>
            <div className="text-sm text-gray-500">
              {editingModal === item.value ? (
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    value={modalEditValue}
                    onChange={(e) => setModalEditValue(e.target.value)}
                    className="w-16 px-2 py-1 border rounded bg-white dark:bg-gray-700"
                    min="0"
                    max={totalAvailable}
                    disabled={isCoin && !isManual} // Disable edit untuk koin otomatis
                  />
                  <button
                    onClick={() => handleSaveEdit(item.value)}
                    className="p-1 text-green-600 hover:text-green-700"
                    disabled={isCoin && !isManual}
                  >
                    <Save size={14} />
                  </button>
                  <button
                    onClick={handleCancelEdit}
                    className="p-1 text-red-600 hover:text-red-700"
                  >
                    <X size={14} />
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <span>
                    {item.count} lembar {isCoin && !isManual && <span className="text-amber-600">(semua)</span>}
                  </span>
                  {(!isCoin || isManual) && (
                    <div className="flex gap-1">
                      <button
                        onClick={() => handleStartEdit(item)}
                        className="p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                        title="Edit jumlah"
                      >
                        <Edit2 size={12} />
                      </button>
                      {isManual && (
                        <button
                          onClick={() => handleResetAllocation(item.value)}
                          className="p-1 text-red-400 hover:text-red-600 dark:hover:text-red-300"
                          title="Reset ke otomatis"
                        >
                          <RotateCcw size={12} />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
        <div className="text-right">
          <div className="font-bold text-lg">Rp {formatIDR(item.total)}</div>
          {isCoin && !isManual && (
            <div className="text-xs text-amber-600 dark:text-amber-400">
              Auto
            </div>
          )}
        </div>
      </div>
      <div className="h-1.5 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
        <div 
          className={`h-full ${isCoin ? 'bg-amber-500' : 'bg-blue-500'}`}
        />
      </div>
    </div>
  );
}

// Helper function untuk format currency
const formatIDR = (num: number) => new Intl.NumberFormat('id-ID').format(num);

export default App;