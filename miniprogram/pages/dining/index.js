const mealStore = require("../../utils/mealStore");

Page({
  data: {
    plans: [],
    currentIndex: 0,
    currentHint: "本周餐表",
  },

  onShow() {
    this.loadPlans();
  },

  onPullDownRefresh() {
    this.loadPlans();
    wx.stopPullDownRefresh();
  },

  loadPlans() {
    const plans = mealStore.getMealPlans().filter((plan) => plan.status === "approved");
    const currentIndex = Math.min(this.data.currentIndex, Math.max(plans.length - 1, 0));
    const currentWeek = mealStore.createMealPlan().startDate;
    this.setData({
      plans,
      currentIndex,
      currentHint: plans.length && plans[currentIndex].startDate === currentWeek ? "本周餐表" : "历史餐表",
    });
  },

  handleSwiperChange(event) {
    const currentIndex = event.detail.current;
    this.setData({
      currentIndex,
      currentHint: this.data.plans[currentIndex].startDate === mealStore.createMealPlan().startDate ? "本周餐表" : "历史餐表",
    });
  },

  openManage() {
    wx.navigateTo({
      url: "/pages/diningManage/index",
    });
  },
});
