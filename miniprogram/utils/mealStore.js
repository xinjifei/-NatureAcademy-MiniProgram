const STORAGE_KEY = "nature_school_meal_plans_v1";

const DAY_NAMES = ["周一", "周二", "周三", "周四", "周五"];

function pad(value) {
  return String(value).padStart(2, "0");
}

function formatDate(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function getMonday(offsetWeeks = 0) {
  const date = new Date();
  const day = date.getDay() || 7;
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() - day + 1 + offsetWeeks * 7);
  return date;
}

function createDays(monday, seeded = false) {
  const sampleMeals = [
    ["小米南瓜粥、鸡蛋", "番茄炖牛腩、时蔬、米饭", "时令水果"],
    ["豆浆、全麦馒头", "清蒸鱼、炒青菜、米饭", "酸奶"],
    ["山药粥、玉米", "香菇鸡块、双蔬、米饭", "苹果"],
    ["牛奶、紫薯", "肉末蒸蛋、青菜、米饭", "坚果"],
    ["红豆粥、鸡蛋", "菌菇炖肉、时蔬、米饭", "香蕉"],
  ];

  return DAY_NAMES.map((name, index) => {
    const date = new Date(monday);
    date.setDate(monday.getDate() + index);
    const meals = seeded ? sampleMeals[index] : ["", "", ""];
    return {
      name,
      date: formatDate(date),
      breakfast: meals[0],
      breakfastProvider: "",
      lunch: meals[1],
      lunchProvider: "",
      snack: meals[2],
      snackProvider: "",
    };
  });
}

function createMealPlan(offsetWeeks = 0, seeded = false, approved = false) {
  const monday = getMonday(offsetWeeks);
  const friday = new Date(monday);
  friday.setDate(monday.getDate() + 4);
  const startDate = formatDate(monday);
  const endDate = formatDate(friday);

  return {
    id: `meal-${startDate}-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    title: `${monday.getMonth() + 1}月第${Math.ceil(monday.getDate() / 7)}周餐表`,
    startDate,
    endDate,
    status: approved ? "approved" : "draft",
    statusText: approved ? "使用中" : "草稿",
    days: createDays(monday, seeded),
    updatedAt: new Date().toISOString(),
  };
}

function sortPlans(plans) {
  return plans.sort((a, b) => b.startDate.localeCompare(a.startDate));
}

function ensurePlans() {
  const stored = wx.getStorageSync(STORAGE_KEY);
  if (Array.isArray(stored)) {
    return sortPlans(stored);
  }

  const initialPlans = [
    createMealPlan(0, true, true),
    createMealPlan(-1, true, true),
    createMealPlan(-2, true, true),
  ];
  wx.setStorageSync(STORAGE_KEY, initialPlans);
  return initialPlans;
}

function getMealPlans() {
  // TODO(云端): 改为查询 mealPlans 集合，只返回当前用户有权查看的餐表。
  return ensurePlans().map((plan) => ({
    ...plan,
    statusText: plan.status === "approved" ? "使用中" : "草稿",
    days: plan.days.map((day) => ({
      breakfastProvider: "",
      lunchProvider: "",
      snackProvider: "",
      ...day,
    })),
  }));
}

function saveMealPlan(plan) {
  // TODO(云端): 改为调用云函数，由云函数校验角色、数据内容和餐表状态后写入数据库。
  const plans = ensurePlans();
  const normalized = {
    ...plan,
    statusText: plan.status === "approved" ? "使用中" : "草稿",
    updatedAt: new Date().toISOString(),
  };
  const index = plans.findIndex((item) => item.id === normalized.id);
  if (index >= 0) {
    plans[index] = normalized;
  } else {
    plans.unshift(normalized);
  }
  wx.setStorageSync(STORAGE_KEY, sortPlans(plans));
  return normalized;
}

function deleteMealPlan(id) {
  // TODO(云端): 改为调用删除/归档云函数，仅允许管理员或老师操作。
  const plans = ensurePlans().filter((item) => item.id !== id);
  wx.setStorageSync(STORAGE_KEY, plans);
  return plans;
}

module.exports = {
  createMealPlan,
  deleteMealPlan,
  getMealPlans,
  saveMealPlan,
};
