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
    const plans = mealStore.getMealPlans();
    const currentIndex = Math.min(this.data.currentIndex, Math.max(plans.length - 1, 0));
    this.setData({
      plans,
      currentIndex,
      currentHint: currentIndex === 0 ? "本周餐表" : `历史餐表 · 第 ${currentIndex + 1} 份`,
    });
  },

  handleSwiperChange(event) {
    const currentIndex = event.detail.current;
    this.setData({
      currentIndex,
      currentHint: currentIndex === 0 ? "本周餐表" : `历史餐表 · 第 ${currentIndex + 1} 份`,
    });
  },

  openManage() {
    wx.navigateTo({
      url: "/pages/diningManage/index",
    });
  },
});
