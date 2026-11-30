const mealStore = require("../../utils/mealStore");

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

Page({
  data: {
    drafts: [],
    activePlans: [],
    pickerLabels: [],
    selectedIndex: 0,
    currentPlan: null,
    mode: "",
    dirty: false,
  },

  onLoad() {
    this.loadPlans();
  },

  loadPlans(preferredId) {
    const plans = mealStore.getMealPlans();
    const drafts = plans.filter((item) => item.status === "draft");
    const activePlans = plans.filter((item) => item.status === "approved");
    const current = preferredId ? plans.find((item) => item.id === preferredId) : plans.find((item) => this.data.currentPlan && item.id === this.data.currentPlan.id);
    const mode = current ? (current.status === "draft" ? "fill" : "edit") : "";
    const selectedIndex = current ? activePlans.findIndex((item) => item.id === current.id) : 0;
    this.setData({
      drafts,
      activePlans,
      pickerLabels: activePlans.map((item) => `${item.title}（${item.startDate}）`),
      selectedIndex: Math.max(selectedIndex, 0),
      currentPlan: current ? clone(current) : null,
      mode,
      dirty: false,
    });
  },

  discardThen(next) {
    if (!this.data.dirty) {
      next();
      return;
    }
    wx.showModal({
      title: "未保存的修改",
      content: "切换餐表会丢失当前未保存的内容，确定继续吗？",
      success: (result) => {
        if (result.confirm) next();
      },
    });
  },

  openDraft(event) {
    const id = event.currentTarget.dataset.id;
    this.discardThen(() => this.loadPlans(id));
  },

  selectActivePlan(event) {
    const selectedIndex = Number(event.detail.value);
    const plan = this.data.activePlans[selectedIndex];
    if (!plan) return;
    this.discardThen(() => this.loadPlans(plan.id));
  },

  handleTitleInput(event) {
    this.setData({ "currentPlan.title": event.detail.value, dirty: true });
  },

  handleMealInput(event) {
    const { dayIndex, field } = event.currentTarget.dataset;
    this.setData({
      [`currentPlan.days[${dayIndex}].${field}`]: event.detail.value,
      dirty: true,
    });
  },

  createPlan() {
    this.discardThen(() => {
      const existingDates = new Set(mealStore.getMealPlans().map((item) => item.startDate));
      let offsetWeeks = 1;
      let newPlan = mealStore.createMealPlan(offsetWeeks);
      while (existingDates.has(newPlan.startDate)) {
        offsetWeeks += 1;
        newPlan = mealStore.createMealPlan(offsetWeeks);
      }
      mealStore.saveMealPlan(newPlan);
      this.loadPlans(newPlan.id);
      wx.showToast({ title: "已新建草稿" });
    });
  },

  savePlan() {
    if (!this.validateTitle()) return;
    const plan = mealStore.saveMealPlan(this.data.currentPlan);
    this.loadPlans(plan.id);
    wx.showToast({ title: plan.status === "draft" ? "草稿已保存" : "修改已保存" });
  },

  approvePlan() {
    if (this.data.mode !== "fill" || !this.validateTitle()) return;
    const incomplete = this.data.currentPlan.days.some(
      (day) => !day.breakfast.trim() || !day.lunch.trim() || !day.snack.trim()
    );
    if (incomplete) {
      wx.showToast({ title: "请先填写完整餐表", icon: "none" });
      return;
    }
    // TODO(云端): 由云函数校验当前用户是否为班长或老师，再批准餐表。
    const plan = mealStore.saveMealPlan({ ...this.data.currentPlan, status: "approved" });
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
        this.setData({ currentPlan: null, mode: "", dirty: false });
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
