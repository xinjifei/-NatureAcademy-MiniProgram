const mealStore = require("../../utils/mealStore");

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

Page({
  data: {
    plans: [],
    pickerLabels: [],
    selectedIndex: 0,
    currentPlan: null,
    advancedOpen: false,
  },

  onLoad() {
    this.loadPlans();
  },

  loadPlans(preferredId) {
    const plans = mealStore.getMealPlans();
    let selectedIndex = preferredId ? plans.findIndex((item) => item.id === preferredId) : this.data.selectedIndex;
    if (selectedIndex < 0 || selectedIndex >= plans.length) {
      selectedIndex = 0;
    }

    this.setData({
      plans,
      pickerLabels: plans.map((item) => `${item.title}（${item.statusText}）`),
      selectedIndex,
      currentPlan: plans.length ? clone(plans[selectedIndex]) : null,
    });
  },

  selectPlan(event) {
    const selectedIndex = Number(event.detail.value);
    this.setData({
      selectedIndex,
      currentPlan: clone(this.data.plans[selectedIndex]),
    });
  },

  handleTitleInput(event) {
    this.setData({
      "currentPlan.title": event.detail.value,
    });
  },

  handleMealInput(event) {
    const { dayIndex, field } = event.currentTarget.dataset;
    this.setData({
      [`currentPlan.days[${dayIndex}].${field}`]: event.detail.value,
    });
  },

  toggleAdvanced() {
    this.setData({
      advancedOpen: !this.data.advancedOpen,
    });
  },

  createPlan() {
    const existingDates = new Set(this.data.plans.map((item) => item.startDate));
    let offsetWeeks = 1;
    let newPlan = mealStore.createMealPlan(offsetWeeks);
    while (existingDates.has(newPlan.startDate) && offsetWeeks < 52) {
      offsetWeeks += 1;
      newPlan = mealStore.createMealPlan(offsetWeeks);
    }
    mealStore.saveMealPlan(newPlan);
    this.loadPlans(newPlan.id);
    wx.showToast({ title: "已新建餐表" });
  },

  saveDraft() {
    if (!this.validateTitle()) return;
    const plan = {
      ...this.data.currentPlan,
      status: "draft",
    };
    mealStore.saveMealPlan(plan);
    this.loadPlans(plan.id);
    wx.showToast({ title: "草稿已保存" });
  },

  approvePlan() {
    if (!this.validateTitle()) return;
    const incomplete = this.data.currentPlan.days.some(
      (day) => !day.breakfast.trim() || !day.lunch.trim() || !day.snack.trim()
    );
    if (incomplete) {
      wx.showToast({ title: "请先填写完整餐表", icon: "none" });
      return;
    }

    // TODO(云端): 批准操作必须由云函数校验当前用户是否具有老师/管理员角色。
    const plan = {
      ...this.data.currentPlan,
      status: "approved",
    };
    mealStore.saveMealPlan(plan);
    this.loadPlans(plan.id);
    wx.showToast({ title: "已批准并保存" });
  },

  deletePlan() {
    if (!this.data.currentPlan) return;
    wx.showModal({
      title: "删除餐表",
      content: `确定删除“${this.data.currentPlan.title}”吗？`,
      confirmColor: "#a43f36",
      success: (result) => {
        if (!result.confirm) return;
        mealStore.deleteMealPlan(this.data.currentPlan.id);
        this.setData({ selectedIndex: 0 });
        this.loadPlans();
        wx.showToast({ title: "已删除" });
      },
    });
  },

  validateTitle() {
    if (!this.data.currentPlan || !this.data.currentPlan.title.trim()) {
      wx.showToast({ title: "请填写餐表名称", icon: "none" });
      return false;
    }
    return true;
  },
});
