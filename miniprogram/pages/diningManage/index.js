const mealStore = require("../../utils/mealStore");

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function pad(value) {
  return String(value).padStart(2, "0");
}

function formatDate(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function parseDate(value) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

const WEEKDAY_NAMES = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];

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

  handleStartDateChange(event) {
    const startDate = parseDate(event.detail.value);
    const days = this.data.currentPlan.days.map((day, index) => {
      const date = new Date(startDate);
      date.setDate(startDate.getDate() + index);
      return {
        ...day,
        name: WEEKDAY_NAMES[date.getDay()],
        date: formatDate(date),
      };
    });
    this.setData({
      "currentPlan.startDate": days[0].date,
      "currentPlan.endDate": days[days.length - 1].date,
      "currentPlan.days": days,
      dirty: true,
    });
  },

  createPlan() {
    this.discardThen(() => {
      wx.showModal({
        title: "新建草稿",
        content: "确定新建一份空白餐表草稿吗？",
        success: (result) => {
          if (!result.confirm) return;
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
        },
      });
    });
  },

  savePlan() {
    if (!this.validateTitle()) return;
    wx.showModal({
      title: this.data.mode === "fill" ? "保存草稿" : "保存修改",
      content: `确定保存“${this.data.currentPlan.title}”吗？`,
      success: (result) => {
        if (!result.confirm) return;
        const plan = mealStore.saveMealPlan(this.data.currentPlan);
        this.loadPlans(plan.id);
        wx.showToast({ title: plan.status === "draft" ? "草稿已保存" : "修改已保存" });
      },
    });
  },

  saveOrApprovePlan() {
    if (!this.data.currentPlan || !this.validateTitle()) return;
    const isDraft = this.data.currentPlan.status === "draft";
    if (isDraft) {
      const incomplete = this.data.currentPlan.days.some(
        (day) => !day.breakfast.trim() || !day.lunch.trim() || !day.snack.trim()
      );
      if (incomplete) {
        wx.showToast({ title: "请先填写完整餐表", icon: "none" });
        return;
      }
    }
    wx.showModal({
      title: isDraft ? "保存并批准" : "保存餐表",
      content: isDraft
        ? `确定批准“${this.data.currentPlan.title}”并设为使用中吗？`
        : `确定保存对“${this.data.currentPlan.title}”的修改吗？`,
      success: (result) => {
        if (!result.confirm) return;
        // TODO(云端): 由云函数校验当前用户是否为班长或老师，再保存或批准餐表。
        const plan = mealStore.saveMealPlan({
          ...this.data.currentPlan,
          status: isDraft ? "approved" : this.data.currentPlan.status,
        });
        this.loadPlans(plan.id);
        wx.showToast({ title: isDraft ? "已批准并保存" : "餐表已保存" });
      },
    });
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
