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
  X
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

  // Algoritma OPTIMAL: Ambil semua kecil, lalu lengkapi dengan besar, TEPAT 300.000
  const findOptimalAllocation = useMemo(() => {
    // Hitung total uang
    const totalGross = DENOMINATIONS.reduce((sum, den) => 
      sum + (den.value * (counts[den.value] || 0)), 0
    );

    // Jika ada alokasi manual, gunakan itu (dengan validasi)
    const hasManualAllocation = Object.values(manualAllocation).some(count => count > 0);
    
    if (hasManualAllocation) {
      const allocation: AllocationItem[] = [];
      let totalAllocated = 0;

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

      // Batasi maksimal 300.000
      if (totalAllocated > MODAL_TARGET) {
        // Kurangi dari yang terbesar jika melebihi
        allocation.sort((a, b) => b.value - a.value);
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
        const filteredAllocation = allocation.filter(item => item.count > 0);
        return {
          allocation: filteredAllocation,
          totalAllocated: Math.min(MODAL_TARGET, totalAllocated),
          isExact: totalAllocated >= MODAL_TARGET,
          remainingTarget: Math.max(0, MODAL_TARGET - totalAllocated),
          smallMoneyUsed: filteredAllocation
            .filter(item => item.type === 'coin' || item.value <= 5000)
            .reduce((sum, item) => sum + item.total, 0)
        };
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

    // ALGORITMA OTOMATIS YANG BENAR
    const allocation: AllocationItem[] = [];
    let remainingTarget = MODAL_TARGET;
    
    // FASE 1: Ambil SEMUA koin dan uang kecil (1k, 2k, 5k)
    const smallDenoms = DENOMINATIONS.filter(d => 
      d.type === 'coin' || d.value <= 5000
    ).sort((a, b) => a.value - b.value); // dari terkecil
    
    const smallAllocation: AllocationItem[] = [];
    let smallTotal = 0;
    
    for (const den of smallDenoms) {
      const available = counts[den.value] || 0;
      if (available > 0) {
        // AMBIL SEMUA yang tersedia
        const totalValue = den.value * available;
        smallAllocation.push({
          label: den.label,
          count: available,
          total: totalValue,
          type: den.type,
          value: den.value
        });
        smallTotal += totalValue;
      }
    }
    
    // FASE 2: Hitung berapa yang bisa kita ambil dari kecil
    // Kita ingin mengambil sebanyak mungkin kecil, tapi tidak melebihi 300.000
    let smallToTake = 0;
    let smallMoneyUsed = 0;
    
    if (smallTotal <= MODAL_TARGET) {
      // Jika total kecil ≤ 300.000, ambil semua
      allocation.push(...smallAllocation);
      smallMoneyUsed = smallTotal;
      remainingTarget -= smallTotal;
    } else {
      // Jika total kecil > 300.000, ambil sebagian
      // Ambil dari yang terkecil dulu
      smallAllocation.sort((a, b) => a.value - b.value);
      
      for (const item of smallAllocation) {
        if (remainingTarget <= 0) break;
        
        const maxCanTake = Math.min(
          item.count,
          Math.floor(remainingTarget / item.value)
        );
        
        if (maxCanTake > 0) {
          allocation.push({
            ...item,
            count: maxCanTake,
            total: maxCanTake * item.value
          });
          smallMoneyUsed += maxCanTake * item.value;
          remainingTarget -= maxCanTake * item.value;
        }
      }
    }
    
    // FASE 3: Lengkapi dengan uang besar (10k, 20k, 50k, 100k)
    if (remainingTarget > 0) {
      const largeDenoms = DENOMINATIONS
        .filter(d => d.value > 5000)
        .sort((a, b) => a.value - b.value); // dari terkecil
      
      for (const den of largeDenoms) {
        if (remainingTarget <= 0) break;
        
        const available = counts[den.value] || 0;
        if (available > 0) {
          // Cari jumlah yang tepat
          const needed = Math.ceil(remainingTarget / den.value);
          let canTake = Math.min(available, needed);
          
          // Jika mengambil ini membuat lebih, coba kurangi
          if (canTake > 0 && (den.value * canTake) > remainingTarget) {
            // Coba dari 1 sampai canTake
            for (let t = canTake; t >= 1; t--) {
              if ((den.value * t) <= remainingTarget) {
                canTake = t;
                break;
              }
            }
          }
          
          // Jika masih lebih, mungkin kita perlu ambil lebih sedikit dari kecil
          if (canTake > 0 && (den.value * canTake) > remainingTarget) {
            // Skip pecahan ini, cari yang lebih kecil
            continue;
          }
          
          if (canTake > 0) {
            allocation.push({
              label: den.label,
              count: canTake,
              total: den.value * canTake,
              type: den.type,
              value: den.value
            });
            remainingTarget -= den.value * canTake;
          }
        }
      }
    }
    
    // FASE 4: Optimasi akhir - coba tepatkan ke 300.000
    const totalAllocated = allocation.reduce((sum, item) => sum + item.total, 0);
    
    if (totalAllocated !== MODAL_TARGET) {
      const diff = MODAL_TARGET - totalAllocated;
      
      if (diff > 0) {
        // Kurang, coba tambah dari kecil
        const availableSmall = DENOMINATIONS
          .filter(d => d.type === 'coin' || d.value <= 5000)
          .map(den => {
            const allocated = allocation.find(a => a.value === den.value);
            const allocatedCount = allocated ? allocated.count : 0;
            const totalCount = counts[den.value] || 0;
            const available = totalCount - allocatedCount;
            return { den, available };
          })
          .filter(item => item.available > 0)
          .sort((a, b) => a.den.value - b.den.value); // dari terkecil
        
        for (const { den, available } of availableSmall) {
          if (diff <= 0) break;
          
          const canAdd = Math.min(available, Math.floor(diff / den.value));
          if (canAdd > 0) {
            const existing = allocation.find(a => a.value === den.value);
            if (existing) {
              existing.count += canAdd;
              existing.total += canAdd * den.value;
            } else {
              allocation.push({
                label: den.label,
                count: canAdd,
                total: canAdd * den.value,
                type: den.type,
                value: den.value
              });
            }
            remainingTarget -= canAdd * den.value;
            smallMoneyUsed += canAdd * den.value;
          }
        }
      } else if (diff < 0) {
        // Lebih, kurangi dari terbesar
        const excess = -diff;
        allocation.sort((a, b) => b.value - a.value); // dari terbesar
        
        for (let item of allocation) {
          if (excess <= 0) break;
          
          const reduceCount = Math.min(
            item.count,
            Math.ceil(excess / item.value)
          );
          
          if (reduceCount > 0) {
            item.count -= reduceCount;
            item.total -= reduceCount * item.value;
            remainingTarget += reduceCount * item.value;
            
            if (item.type === 'coin' || item.value <= 5000) {
              smallMoneyUsed -= reduceCount * item.value;
            }
          }
        }
        
        // Hapus item dengan count 0
        const filtered = allocation.filter(item => item.count > 0);
        allocation.length = 0;
        allocation.push(...filtered);
      }
    }
    
    // Hitung ulang total
    const finalTotal = allocation.reduce((sum, item) => sum + item.total, 0);
    
    return {
      allocation: allocation.sort((a, b) => a.value - b.value), // urut dari kecil
      totalAllocated: finalTotal,
      isExact: finalTotal >= MODAL_TARGET,
      remainingTarget: Math.max(0, MODAL_TARGET - finalTotal),
      smallMoneyUsed: allocation
        .filter(item => item.type === 'coin' || item.value <= 5000)
        .reduce((sum, item) => sum + item.total, 0)
    };
  }, [counts, manualAllocation]);

  const { allocation, totalAllocated, isExact, remainingTarget, smallMoneyUsed } = findOptimalAllocation;
  const netIncome = totalGross - MODAL_TARGET;

  // Hitung alokasi pendapatan bersih
  const calculateIncomeAllocation = useMemo((): IncomeAllocation[] => {
    const incomeAllocation: IncomeAllocation[] = [];
    const modalUsedCounts: Record<number, number> = {};
    
    // Hitung berapa yang dipakai untuk modal
    allocation.forEach(item => {
      modalUsedCounts[item.value] = item.count;
    });

    // Hitung sisa uang untuk pendapatan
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

    return incomeAllocation.sort((a, b) => b.value - a.value); // Dari terbesar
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

  // Hitung statistik
  const totalSmallMoney = DENOMINATIONS
    .filter(d => d.type === 'coin' || d.value <= 5000)
    .reduce((sum, den) => sum + (den.value * (counts[den.value] || 0)), 0);

  const smallMoneyPercentage = MODAL_TARGET > 0 
    ? (smallMoneyUsed / MODAL_TARGET) * 100 
    : 0;

  const hasManualEdit = Object.values(manualAllocation).some(count => count > 0);
  const isExact300K = totalAllocated === MODAL_TARGET;

  return (
    <div className={`min-h-screen transition-colors ${darkMode ? 'dark bg-gray-900' : 'bg-gray-50'}`}>
      <div className="max-w-6xl mx-auto p-4 md:p-6">
        
        {/* Header */}
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold text-gray-800 dark:text-white flex items-center gap-2">
              <Target className="text-blue-600 dark:text-blue-400" size={28} />
              <span className="text-blue-600 dark:text-blue-400">KASIR</span> OPTIMAL
            </h1>
            <p className="text-gray-500 dark:text-gray-400">Alokasi Modal Tepat Rp 300.000</p>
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
            <div className="text-sm text-gray-500 dark:text-gray-400 mt-2">Total Uang Kas</div>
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
              {Math.round(smallMoneyPercentage)}%
            </div>
            <div className="text-sm text-gray-500 dark:text-gray-400 mt-2">Modal Recehan</div>
            <div className="mt-4 h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
              <div 
                className="h-full bg-purple-500 transition-all duration-500"
                style={{ width: `${Math.min(100, smallMoneyPercentage)}%` }}
              />
            </div>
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
                      className={`p-4 rounded-xl border-2 ${darkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'}`}
                    >
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-3">
                          <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${den.type === 'coin' ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400' : 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'}`}>
                            {den.type === 'coin' ? <Coins size={24} /> : <Banknote size={24} />}
                          </div>
                          <div>
                            <div className="font-bold text-lg">{den.label}</div>
                            <div className="text-sm text-gray-500">Rp {formatIDR(den.value)}</div>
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

              <div className="space-y-3 mb-6 max-h-96 overflow-y-auto pr-2">
                {allocation.length > 0 ? (
                  allocation.map((item, idx) => {
                    const totalAvailable = counts[item.value] || 0;
                    const manualCount = manualAllocation[item.value];
                    const isManual = manualCount !== undefined;
                    
                    return (
                      <div key={idx} className="space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${item.type === 'coin' ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400' : 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'}`}>
                              {item.type === 'coin' ? <Coins size={18} /> : <Banknote size={18} />}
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
                                    />
                                    <button
                                      onClick={() => handleSaveEdit(item.value)}
                                      className="p-1 text-green-600 hover:text-green-700"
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
                                    <span>{item.count} lembar</span>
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
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="font-bold text-lg">Rp {formatIDR(item.total)}</div>
                          </div>
                        </div>
                        <div className="h-1.5 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                          <div 
                            className={`h-full ${item.type === 'coin' ? 'bg-amber-500' : 'bg-blue-500'}`}
                          />
                        </div>
                      </div>
                    );
                  })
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
          <p>KASIR OPTIMAL v7 • Algoritma optimal untuk alokasi modal tepat Rp 300.000</p>
          <p className="mt-1">Prioritas uang kecil • Tepat 300.000 • Pendapatan bersih otomatis terhitung</p>
        </div>
      </div>
    </div>
  );
}

export default App;