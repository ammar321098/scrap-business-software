// Stub service - backend removed
// This provides minimal functionality to prevent build errors

const calculateDailySalary = (employee) => {
  if (!employee.salary || employee.salary <= 0) return 0;
  const daysPerMonth = 30;
  return Math.round(employee.salary / daysPerMonth);
};

const calculateAccumulatedSalary = (employee, transactions = [], salaryIncrements = []) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0); // Normalize to midnight
  
  // Get hire date
  let hireDate = today;
  if (employee.hireDate || employee.hire_date) {
    hireDate = new Date(employee.hireDate || employee.hire_date);
    hireDate.setHours(0, 0, 0, 0); // Normalize to midnight
  }
  
  // Get last payment date - if not set, use hire date
  let lastPaymentDate = hireDate;
  if (employee.last_payment_date) {
    lastPaymentDate = new Date(employee.last_payment_date);
    lastPaymentDate.setHours(0, 0, 0, 0); // Normalize to midnight
  }
  
  // Calculate current balance from transactions
  let currentBalance = parseFloat(employee.current_balance) || 0;
  
  // Calculate days worked: from the day AFTER last payment to today (inclusive)
  const startDate = new Date(lastPaymentDate);
  startDate.setDate(startDate.getDate() + 1); // Start from day after last payment
  
  // If startDate > today, return 0 (payment was today or in the future)
  if (startDate > today) {
    return {
      dailySalary: calculateDailySalary(employee),
      daysWorked: 0,
      accumulatedSalary: 0,
      lastPaymentDate: lastPaymentDate.toISOString().split('T')[0],
      lastCalculated: today.toISOString(),
      totalBalance: currentBalance,
      salaryPeriods: []
    };
  }
  
  // Sort salary increments by date (oldest first)
  const sortedIncrements = [...salaryIncrements].sort((a, b) => {
    const dateA = new Date(a.increment_date);
    const dateB = new Date(b.increment_date);
    return dateA - dateB;
  });
  
  // Build salary periods
  const salaryPeriods = [];
  let currentPeriodStart = new Date(startDate);
  let currentSalary = employee.salary || 0;
  
  // If there are increments, we need to calculate salary for each period
  if (sortedIncrements.length > 0) {
    // Find the salary that was active at the start date
    let activeSalaryAtStart = employee.salary || 0;
    for (let i = sortedIncrements.length - 1; i >= 0; i--) {
      const incDate = new Date(sortedIncrements[i].increment_date);
      incDate.setHours(0, 0, 0, 0);
      if (incDate < startDate) {
        activeSalaryAtStart = sortedIncrements[i].new_salary;
        break;
      }
    }
    currentSalary = activeSalaryAtStart;
    
    // Process each increment that falls within the period
    for (const increment of sortedIncrements) {
      const incDate = new Date(increment.increment_date);
      incDate.setHours(0, 0, 0, 0);
      
      // Only process increments that are after start date and before/on today
      if (incDate >= startDate && incDate <= today) {
        // Calculate days for the period before this increment
        const periodEnd = new Date(incDate);
        periodEnd.setDate(periodEnd.getDate() - 1); // Day before increment
        
        if (currentPeriodStart <= periodEnd) {
          const daysInPeriod = Math.floor((periodEnd - currentPeriodStart) / (1000 * 60 * 60 * 24)) + 1;
          const periodSalary = (currentSalary / 30) * daysInPeriod;
          
          salaryPeriods.push({
            startDate: new Date(currentPeriodStart),
            endDate: new Date(periodEnd),
            salary: currentSalary,
            dailySalary: Math.round(currentSalary / 30),
            days: daysInPeriod,
            amount: periodSalary
          });
        }
        
        // Update for next period
        currentPeriodStart = new Date(incDate);
        currentSalary = increment.new_salary;
      }
    }
  }
  
  // Calculate remaining period from last increment (or start) to today
  if (currentPeriodStart <= today) {
    const daysInPeriod = Math.floor((today - currentPeriodStart) / (1000 * 60 * 60 * 24)) + 1;
    const periodSalary = (currentSalary / 30) * daysInPeriod;
    
    salaryPeriods.push({
      startDate: new Date(currentPeriodStart),
      endDate: new Date(today),
      salary: currentSalary,
      dailySalary: Math.round(currentSalary / 30),
      days: daysInPeriod,
      amount: periodSalary
    });
  }
  
  // Calculate total accumulated salary
  const accumulatedSalary = salaryPeriods.reduce((sum, period) => sum + period.amount, 0);
  const totalDaysWorked = salaryPeriods.reduce((sum, period) => sum + period.days, 0);
  const currentDailySalary = calculateDailySalary(employee);
  
  return {
    dailySalary: currentDailySalary,
    daysWorked: totalDaysWorked,
    accumulatedSalary: Math.round(accumulatedSalary),
    lastPaymentDate: lastPaymentDate.toISOString().split('T')[0],
    lastCalculated: today.toISOString(),
    totalBalance: currentBalance + accumulatedSalary,
    salaryPeriods: salaryPeriods.map(p => ({
      startDate: p.startDate.toISOString().split('T')[0],
      endDate: p.endDate.toISOString().split('T')[0],
      salary: p.salary,
      dailySalary: p.dailySalary,
      days: p.days,
      amount: Math.round(p.amount)
    }))
  };
};

// Helper function to get effective salary for a given date
const getEffectiveSalary = (employee, salaryIncrements = [], date) => {
  const targetDate = new Date(date);
  targetDate.setHours(0, 0, 0, 0);
  
  // Sort increments by date (newest first)
  const sortedIncrements = [...salaryIncrements].sort((a, b) => {
    const dateA = new Date(a.increment_date);
    const dateB = new Date(b.increment_date);
    return dateB - dateA;
  });
  
  // Find the most recent increment before or on the target date
  for (const increment of sortedIncrements) {
    const incDate = new Date(increment.increment_date);
    incDate.setHours(0, 0, 0, 0);
    if (incDate <= targetDate) {
      return increment.new_salary;
    }
  }
  
  // If no increment found, return current salary
  return employee.salary || 0;
};

module.exports = {
  calculateDailySalary,
  calculateAccumulatedSalary,
  getEffectiveSalary
};
