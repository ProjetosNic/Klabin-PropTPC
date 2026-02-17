sap.ui.define(
  [
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/viz/ui5/data/FlattenedDataset",
    "sap/viz/ui5/controls/common/feeds/FeedItem",
    "sap/m/SelectDialog",
    "sap/m/StandardListItem",
    "sap/m/MessageToast",
  ],
  (
    Controller,
    JSONModel,
    Filter,
    FilterOperator,
    FlattenedDataset,
    FeedItem,
    SelectDialog,
    StandardListItem,
    MessageToast,
  ) => {
    "use strict";

    return Controller.extend("zppindflorestal.consumotpc.controller.cons_tpc", {
      onInit() {
        const oView = this.getView();

        oView.addEventDelegate({
          onBeforeShow: () => {
            this._loadChartData();
          },
        });

        if (oView.getModel()) {
          this._loadChartData();
        }
      },

      // =========================
      // Value Helps (OData distinct)
      // =========================
      onValueHelpPatios() {
        this._openVHFromOData({
          title: "Selecionar Pátios",
          inputId: "idPatiosInput",
          entitySet: "/ZC_Cons_Prop_TPC_Query",
          field: "Patios",
          // opcional: ao selecionar, já atualiza os gráficos
          refreshOnConfirm: false,
        });
      },

      onValueHelpTurnos() {
        this._openVHFromOData({
          title: "Selecionar Turnos",
          inputId: "idTurnosInput",
          entitySet: "/ZC_Cons_Prop_TPC_Query",
          field: "Turnos",
          refreshOnConfirm: false,
        });
      },

      onValueHelpLinha() {
        this._openVHFromOData({
          title: "Selecionar Linha de Produção",
          inputId: "idLinhaInput",
          entitySet: "/ZC_Cons_Prop_TPC_Query",
          field: "LinhaProducao",
          refreshOnConfirm: false,
        });
      },

      onValueHelpTipoConsumo() {
        this._openVHFromOData({
          title: "Selecionar Tipo de Consumo",
          inputId: "idTipoConsumoInput",
          entitySet: "/ZC_Cons_Prop_TPC_Query",
          field: "TipoConsumo",
          refreshOnConfirm: false,
        });
      },

      onValueHelpFiltroPuma() {
        this._openVHFromOData({
          title: "Selecionar Filtro PUMA",
          inputId: "idFiltroPumaInput",
          entitySet: "/ZC_Cons_Prop_TPC_Query",
          field: "FiltroPuma",
          refreshOnConfirm: false,
        });
      },

      _openVHFromOData({ title, inputId, entitySet, field, refreshOnConfirm }) {
        const oView = this.getView();
        const oModel = oView.getModel();
        if (!oModel) {
          console.error("Modelo OData não está disponível");
          return;
        }

        const aFilters = this._getBaseFiltersForVH();

        oView.setBusy(true);

        this._readDistinctValues(entitySet, field, aFilters)
          .then((aValues) => {
            if (!aValues.length) {
              MessageToast.show("Nenhum valor encontrado para o filtro atual.");
              return;
            }
            this._openSelectDialog({
              title,
              inputId,
              values: aValues,
              refreshOnConfirm: !!refreshOnConfirm,
            });
          })
          .catch((e) => {
            console.error(`Erro ao carregar ValueHelp (${field}):`, e);
            MessageToast.show("Erro ao carregar valores do matchcode.");
          })
          .finally(() => {
            oView.setBusy(false);
          });
      },

      _readDistinctValues(sEntitySet, sField, aFilters = []) {
        const oModel = this.getView().getModel();

        return new Promise((resolve, reject) => {
          oModel.read(sEntitySet, {
            filters: aFilters,
            urlParameters: {
              $select: sField,
              $top: "5000",
            },
            success: (oData) => {
              const aRows = (oData && oData.results) ? oData.results : [];
              const set = new Set();

              aRows.forEach((r) => {
                const v = r[sField];
                if (v !== null && v !== undefined) {
                  const s = String(v).trim();
                  if (s) set.add(s);
                }
              });

              const aDistinct = Array.from(set).sort((a, b) =>
                a.localeCompare(b),
              );
              resolve(aDistinct);
            },
            error: (err) => reject(err),
          });
        });
      },

      _openSelectDialog({ title, inputId, values, refreshOnConfirm }) {
        const oInput = this.byId(inputId);
        if (!oInput) {
          console.error(`Input não encontrado: ${inputId}`);
          return;
        }

        const oVHModel = new JSONModel({
          items: values.map((v) => ({ value: v })),
        });

        const oDlg = new SelectDialog({
          title,
          search: (oEvent) => {
            const sValue = (oEvent.getParameter("value") || "").toLowerCase();
            const oBinding = oEvent.getSource().getBinding("items");
            if (!oBinding) return;

            const a = sValue
              ? [new Filter("value", FilterOperator.Contains, sValue)]
              : [];
            oBinding.filter(a);
          },
          liveChange: (oEvent) => {
            const sValue = (oEvent.getParameter("value") || "").toLowerCase();
            const oBinding = oEvent.getSource().getBinding("items");
            if (!oBinding) return;

            const a = sValue
              ? [new Filter("value", FilterOperator.Contains, sValue)]
              : [];
            oBinding.filter(a);
          },
          confirm: (oEvent) => {
            const oItem = oEvent.getParameter("selectedItem");
            if (oItem) {
              oInput.setValue(oItem.getTitle());

              // opcional: atualiza o gráfico imediatamente ao selecionar
              if (refreshOnConfirm) {
                this._loadChartData();
              }
            }
          },
        });

        oDlg.setModel(oVHModel, "vh");
        oDlg.bindAggregation("items", {
          path: "vh>/items",
          template: new StandardListItem({
            title: "{vh>value}",
          }),
        });

        oDlg.open();
      },

      _getBaseFiltersForVH() {
        // Por padrão: filtra por Data (se preenchida)
        const aFilters = [];

        const oDatePicker = this.byId("idDatePicker");
        const sDate = oDatePicker ? oDatePicker.getValue() : null;

        if (sDate) {
          const d = new Date(sDate);
          if (!Number.isNaN(d.getTime())) {
            aFilters.push(new Filter("Data", FilterOperator.EQ, d));
          }
        }

        return aFilters;
      },

      // =========================
      // Filtros (Inputs -> OData)
      // =========================
      _getSelectedFilterValue: function (sInputId) {
        const oInput = this.byId(sInputId);
        if (!oInput) return "";
        const v = oInput.getValue();
        return v ? String(v).trim() : "";
      },

      _getFiltersFromInputs: function () {
        const a = [];

        const sPatios = this._getSelectedFilterValue("idPatiosInput");
        const sTurnos = this._getSelectedFilterValue("idTurnosInput");
        const sLinha = this._getSelectedFilterValue("idLinhaInput");
        const sTipoConsumo = this._getSelectedFilterValue("idTipoConsumoInput");
        const sFiltroPuma = this._getSelectedFilterValue("idFiltroPumaInput");

        // Ajuste os nomes dos campos conforme seu $metadata
        if (sPatios) a.push(new Filter("Patios", FilterOperator.EQ, sPatios));
        if (sTurnos) a.push(new Filter("Turnos", FilterOperator.EQ, sTurnos));
        if (sLinha) a.push(new Filter("LinhaProducao", FilterOperator.EQ, sLinha));
        if (sTipoConsumo) a.push(new Filter("TipoConsumo", FilterOperator.EQ, sTipoConsumo));
        if (sFiltroPuma) a.push(new Filter("FiltroPuma", FilterOperator.EQ, sFiltroPuma));

        return a;
      },

      // =========================
      // Eventos
      // =========================
      onDatePickerChange() {
        // se quiser atualizar na troca da data, descomente:
        // this._loadChartData();
      },

      onPatiosChange() {},

      onFiltrarButtonPress() {
        // Aqui sim: o gráfico vai respeitar os Inputs
        this._loadChartData();
      },

      // =========================
      // Charts
      // =========================
      _loadChartData() {
        const oView = this.getView();
        const oModel = oView.getModel();

        if (!oModel) {
          console.error("Modelo OData não está disponível");
          return;
        }

        const oDatePicker = oView.byId("idDatePicker");
        const sDate = oDatePicker ? oDatePicker.getValue() : "2024-11-07";

        const aCommonFilters = this._getFiltersFromInputs();

        // Eucalipto
        oModel.read("/ZC_Cons_Prop_TPC_Query", {
          filters: [
            new Filter("TipoMaterial", FilterOperator.EQ, "E"),
            new Filter("Data", FilterOperator.EQ, new Date(sDate)),
            ...aCommonFilters,
          ],
          success: (oData) => {
            const aItems = this._buildChartData(oData, "VolumeTotalEucalipto");
            const oChartModel = new JSONModel({ results: aItems });
            const aPercentItems = this._buildPercentChartData(
              oData,
              "VolumeTotalEucalipto",
            );
            const oPercentChartModel = new JSONModel({ results: aPercentItems });

            const oEucaliptoBar = oView.byId("idEucaliptoBarVizFrame");
            if (oEucaliptoBar) {
              oEucaliptoBar.setLegendVisible(false);
              oEucaliptoBar.setModel(oChartModel);
              oEucaliptoBar.setDataset(
                new FlattenedDataset({
                  dimensions: [{ name: "RangeTpc", value: "{RangeTpc}" }],
                  measures: [{ name: "Volume Total", value: "{VolumeTotal}" }],
                  data: { path: "/results" },
                }),
              );
              oEucaliptoBar.removeAllFeeds();
              oEucaliptoBar.addFeed(
                new FeedItem({
                  uid: "valueAxis",
                  type: "Measure",
                  values: ["Volume Total"],
                }),
              );
              oEucaliptoBar.addFeed(
                new FeedItem({
                  uid: "categoryAxis",
                  type: "Dimension",
                  values: ["RangeTpc"],
                }),
              );
              oEucaliptoBar.setVizProperties(this._getBarVizProperties());
              this._applySingleColorPalette(oEucaliptoBar, "#0e4788");
            }

            const oEucaliptoCombo = oView.byId("idEucaliptoComboVizFrame");
            if (oEucaliptoCombo) {
              oEucaliptoCombo.setLegendVisible(true);
              oEucaliptoCombo.setModel(oPercentChartModel);
              oEucaliptoCombo.setVizType("combination");
              oEucaliptoCombo.setDataset(
                new FlattenedDataset({
                  dimensions: [{ name: "RangeTpc", value: "{RangeTpc}" }],
                  measures: [
                    { name: "% TPC", value: "{PercentTotal}" },
                    { name: "Meta", value: "{Meta}" },
                  ],
                  data: { path: "/results" },
                }),
              );
              oEucaliptoCombo.removeAllFeeds();
              oEucaliptoCombo.addFeed(
                new FeedItem({
                  uid: "valueAxis",
                  type: "Measure",
                  values: ["% TPC", "Meta"],
                }),
              );
              oEucaliptoCombo.addFeed(
                new FeedItem({
                  uid: "categoryAxis",
                  type: "Dimension",
                  values: ["RangeTpc"],
                }),
              );

              oEucaliptoCombo.setVizProperties({
                plotArea: {
                  dataShape: { primaryAxis: ["bar", "line"] },
                  dataLabel: { visible: true, formatString: "0%" },
                  colorPalette: ["#0e4788", "#bfdbd4"],
                },
                valueAxis: { title: { visible: false }, label: { formatString: "0%" } },
                categoryAxis: { title: { visible: false } },
                title: { visible: false },
                legend: { visible: true, bottom: true },
              });

              const iEucaliptoWeightedAvg = this._computeWeightedRangeAvg(
                oData,
                "VolumeTotalEucalipto",
              );
              oView.setModel(
                new JSONModel({ WeightedRangeAvg: iEucaliptoWeightedAvg }),
                "kpiEucalipto",
              );
            }
          },
          error: (oError) => console.error("Erro ao carregar dados Eucalipto:", oError),
        });

        // Pinus Taeda
        oModel.read("/ZC_Cons_Prop_TPC_Query", {
          filters: [
            new Filter("TipoMaterial", FilterOperator.EQ, "T"),
            new Filter("Data", FilterOperator.EQ, new Date(sDate)),
            ...aCommonFilters,
          ],
          success: (oData) => {
            const aItems = this._buildChartData(oData, "VolumeTotalPinusTaeda");
            const oChartModel = new JSONModel({ results: aItems });
            const aPercentItems = this._buildPercentChartData(
              oData,
              "VolumeTotalPinusTaeda",
            );
            const oPercentChartModel = new JSONModel({ results: aPercentItems });

            const oPinusTaedaBar = oView.byId("idPinusTaedaBarVizFrame");
            if (oPinusTaedaBar) {
              oPinusTaedaBar.setLegendVisible(false);
              oPinusTaedaBar.setModel(oChartModel);
              oPinusTaedaBar.setDataset(
                new FlattenedDataset({
                  dimensions: [{ name: "RangeTpc", value: "{RangeTpc}" }],
                  measures: [{ name: "Volume Total", value: "{VolumeTotal}" }],
                  data: { path: "/results" },
                }),
              );
              oPinusTaedaBar.removeAllFeeds();
              oPinusTaedaBar.addFeed(
                new FeedItem({ uid: "valueAxis", type: "Measure", values: ["Volume Total"] }),
              );
              oPinusTaedaBar.addFeed(
                new FeedItem({ uid: "categoryAxis", type: "Dimension", values: ["RangeTpc"] }),
              );
              oPinusTaedaBar.setVizProperties(this._getBarVizProperties());
              this._applySingleColorPalette(oPinusTaedaBar, "#dec104");
            }

            const oPinusTaedaCombo = oView.byId("idPinusTaedaComboVizFrame");
            if (oPinusTaedaCombo) {
              oPinusTaedaCombo.setLegendVisible(false);
              oPinusTaedaCombo.setModel(oPercentChartModel);
              oPinusTaedaCombo.setVizType("combination");
              oPinusTaedaCombo.setDataset(
                new FlattenedDataset({
                  dimensions: [{ name: "RangeTpc", value: "{RangeTpc}" }],
                  measures: [
                    { name: "% TPC", value: "{PercentTotal}" },
                    { name: "Meta", value: "{Meta}" },
                  ],
                  data: { path: "/results" },
                }),
              );
              oPinusTaedaCombo.removeAllFeeds();
              oPinusTaedaCombo.addFeed(
                new FeedItem({ uid: "valueAxis", type: "Measure", values: ["% TPC", "Meta"] }),
              );
              oPinusTaedaCombo.addFeed(
                new FeedItem({ uid: "categoryAxis", type: "Dimension", values: ["RangeTpc"] }),
              );

              oPinusTaedaCombo.setVizProperties({
                plotArea: {
                  dataShape: { primaryAxis: ["bar", "line"] },
                  dataLabel: { visible: true, formatString: "0%" },
                  colorPalette: ["#dec104", "#bfdbd4"],
                },
                valueAxis: { title: { visible: false }, label: { formatString: "0%" } },
                categoryAxis: { title: { visible: false } },
                title: { visible: false },
                legend: { visible: true },
              });

              const iPinusTaedaWeightedAvg = this._computeWeightedRangeAvg(
                oData,
                "VolumeTotalPinusTaeda",
              );
              oView.setModel(
                new JSONModel({ WeightedRangeAvg: iPinusTaedaWeightedAvg }),
                "kpiPinusTaeda",
              );
            }
          },
          error: (oError) => console.error("Erro ao carregar dados Pinus Taeda:", oError),
        });

        // Pinus Não Taeda
        oModel.read("/ZC_Cons_Prop_TPC_Query", {
          filters: [
            new Filter("TipoMaterial", FilterOperator.EQ, "N"),
            new Filter("Data", FilterOperator.EQ, new Date(sDate)),
            ...aCommonFilters,
          ],
          success: (oData) => {
            const aItems = this._buildChartData(oData, "VolumeTotalPinusNaoTaeda");
            const oChartModel = new JSONModel({ results: aItems });
            const aPercentItems = this._buildPercentChartData(
              oData,
              "VolumeTotalPinusNaoTaeda",
            );
            const oPercentChartModel = new JSONModel({ results: aPercentItems });

            const oPinusNaoTaedaBar = oView.byId("idPinusNaoTaedaBarVizFrame");
            if (oPinusNaoTaedaBar) {
              oPinusNaoTaedaBar.setLegendVisible(false);
              oPinusNaoTaedaBar.setModel(oChartModel);
              oPinusNaoTaedaBar.setDataset(
                new FlattenedDataset({
                  dimensions: [{ name: "RangeTpc", value: "{RangeTpc}" }],
                  measures: [{ name: "Volume Total", value: "{VolumeTotal}" }],
                  data: { path: "/results" },
                }),
              );
              oPinusNaoTaedaBar.removeAllFeeds();
              oPinusNaoTaedaBar.addFeed(
                new FeedItem({ uid: "valueAxis", type: "Measure", values: ["Volume Total"] }),
              );
              oPinusNaoTaedaBar.addFeed(
                new FeedItem({ uid: "categoryAxis", type: "Dimension", values: ["RangeTpc"] }),
              );
              oPinusNaoTaedaBar.setVizProperties(this._getBarVizProperties());
              this._applySingleColorPalette(oPinusNaoTaedaBar, "#e38821");
            }

            const oPinusNaoTaedaCombo = oView.byId("idPinusNaoTaedaComboVizFrame");
            if (oPinusNaoTaedaCombo) {
              oPinusNaoTaedaCombo.setLegendVisible(false);
              oPinusNaoTaedaCombo.setModel(oPercentChartModel);
              oPinusNaoTaedaCombo.setVizType("combination");
              oPinusNaoTaedaCombo.setDataset(
                new FlattenedDataset({
                  dimensions: [{ name: "RangeTpc", value: "{RangeTpc}" }],
                  measures: [
                    { name: "% TPC", value: "{PercentTotal}" },
                    { name: "Meta", value: "{Meta}" },
                  ],
                  data: { path: "/results" },
                }),
              );
              oPinusNaoTaedaCombo.removeAllFeeds();
              oPinusNaoTaedaCombo.addFeed(
                new FeedItem({ uid: "valueAxis", type: "Measure", values: ["% TPC", "Meta"] }),
              );
              oPinusNaoTaedaCombo.addFeed(
                new FeedItem({ uid: "categoryAxis", type: "Dimension", values: ["RangeTpc"] }),
              );

              oPinusNaoTaedaCombo.setVizProperties({
                plotArea: {
                  dataShape: { primaryAxis: ["bar", "line"] },
                  dataLabel: { visible: true, formatString: "0%" },
                  colorPalette: ["#e38821", "#bfdbd4"],
                },
                valueAxis: { title: { visible: false }, label: { formatString: "0%" } },
                categoryAxis: { title: { visible: false } },
                title: { visible: false },
                legend: { visible: true },
              });

              const iPinusNaoTaedaWeightedAvg = this._computeWeightedRangeAvg(
                oData,
                "VolumeTotalPinusNaoTaeda",
              );
              oView.setModel(
                new JSONModel({ WeightedRangeAvg: iPinusNaoTaedaWeightedAvg }),
                "kpiPinusNaoTaeda",
              );
            }
          },
          error: (oError) => console.error("Erro ao carregar dados Pinus Não Taeda:", oError),
        });
      },

      // =========================
      // Helpers de gráfico (mantidos)
      // =========================
      _buildChartData(oData, sVolumeField) {
        const aggregatedData = {};

        (oData.results || []).forEach((item) => {
          const rangeTpc = item.RangeTcp ?? item.RangeTpc;
          if (rangeTpc === undefined || rangeTpc === null) return;

          const volume = parseFloat(item[sVolumeField]) || 0;

          if (!aggregatedData[rangeTpc]) aggregatedData[rangeTpc] = { volume: 0 };
          aggregatedData[rangeTpc].volume += volume;
        });

        const chartData = Object.keys(aggregatedData)
          .map((key) => {
            const rangeInfo = this._mapRangeTpc(key);
            return {
              RangeTpc: rangeInfo.label,
              VolumeTotal: aggregatedData[key].volume,
              _order: rangeInfo.order,
            };
          })
          .sort((a, b) => a._order - b._order);

        return chartData.map(({ _order, ...rest }) => rest);
      },

      _buildPercentChartData(oData, sVolumeField) {
        const aggregatedData = {};

        (oData.results || []).forEach((item) => {
          const rangeKey = item.RangeTcp ?? item.RangeTpc;
          if (rangeKey === undefined || rangeKey === null) return;

          const volume = parseFloat(item[sVolumeField]) || 0;
          const meta = parseFloat(item.meta);

          if (!aggregatedData[rangeKey]) {
            aggregatedData[rangeKey] = { volume: 0, meta: 0, metaCount: 0 };
          }

          aggregatedData[rangeKey].volume += volume;
          if (!Number.isNaN(meta)) {
            aggregatedData[rangeKey].meta += meta;
            aggregatedData[rangeKey].metaCount += 1;
          }
        });

        const total = Object.keys(aggregatedData).reduce(
          (sum, key) => sum + aggregatedData[key].volume,
          0,
        );

        const chartData = Object.keys(aggregatedData)
          .map((key) => {
            const rangeInfo = this._mapRangeTpc(key);
            const bucket = aggregatedData[key];

            const percent = total > 0 ? (bucket.volume / total) * 100 : 0;
            const metaAvg = bucket.metaCount > 0 ? bucket.meta / bucket.metaCount : bucket.meta;

            return {
              RangeTpc: rangeInfo.label,
              PercentTotal: Math.round(percent) / 100,
              Meta: metaAvg !== null && metaAvg !== undefined ? metaAvg / 100 : metaAvg,
              _order: rangeInfo.order,
            };
          })
          .sort((a, b) => a._order - b._order);

        return chartData.map(({ _order, ...rest }) => rest);
      },

      _computeWeightedRangeAvg(oData, sVolumeField) {
        const results = oData.results || [];
        let sum = 0;
        let total = 0;

        results.forEach((item) => {
          const rangeKey = item.RangeTcp ?? item.RangeTpc;
          const volume = parseFloat(item[sVolumeField]) || 0;
          const midpoint = this._rangeKeyToMidpoint(rangeKey);

          if (midpoint !== null && !Number.isNaN(volume) && volume > 0) {
            sum += midpoint * volume;
            total += volume;
          }
        });

        return total === 0 ? 0 : Math.round(sum / total);
      },

      _rangeKeyToMidpoint(sRangeKey) {
        switch (String(sRangeKey)) {
          case "0": return 15;
          case "31": return (31 + 60) / 2;
          case "61": return (61 + 90) / 2;
          case "91": return (91 + 120) / 2;
          case "121": return (121 + 180) / 2;
          case "180":
          case "181": return 200;
          default: {
            const n = parseFloat(sRangeKey);
            return Number.isFinite(n) ? n : null;
          }
        }
      },

      _mapRangeTpc(sRangeKey) {
        switch (sRangeKey) {
          case "0": return { label: "0 - 30", order: 0 };
          case "31": return { label: "31 - 60", order: 1 };
          case "61": return { label: "61 - 90", order: 2 };
          case "91": return { label: "91 - 120", order: 3 };
          case "121": return { label: "121 - 180", order: 4 };
          case "180":
          case "181": return { label: "> 180", order: 5 };
          default: return { label: sRangeKey, order: 99 };
        }
      },

      _getBarVizProperties() {
        return {
          plotArea: {
            dataLabel: {
              visible: true,
              formatString: ["#,##0.00"],
            },
          },
          valueAxis: { title: { visible: false } },
          categoryAxis: { title: { visible: false } },
        };
      },

      _applySingleColorPalette(oFrame, sColor) {
        if (!oFrame || !sColor) return;
        oFrame.setVizProperties({
          plotArea: {
            colorPalette: [sColor, sColor],
          },
        });
      },
    });
  },
);
