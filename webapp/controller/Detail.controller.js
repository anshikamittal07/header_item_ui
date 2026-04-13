sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/m/MessageToast",
    "sap/m/MessageBox"
], (Controller, MessageToast, MessageBox) => {
    "use strict";

    return Controller.extend("com.sap.headeritemui.controller.Detail", {

        onInit() {
            this._oRouter = this.getOwnerComponent().getRouter();
            this._oRouter.getRoute("RouteDetail")
            .attachPatternMatched(this._onObjectMatched, this);
        },

        _onObjectMatched: function (oEvent) {
            let sID = oEvent.getParameter("arguments").param1;
            this._sCurrentID = sID;

            if (sID === "NEW") {
                this._initCreateMode();
            } else {
                this._loadData(sID);
            }
        },

        _initCreateMode: function () {
            let oData = {
                Mode: "Edit",
                Header: {
                    ID: "",
                    statusDesc: "Draft",
                    overallComments: ""
                },
                Items: []
            };
            let oModel = this.getOwnerComponent().getModel("appModel");
            oModel.setData(oData);
        },

        _loadData: function (sID) {
            let oODataModel = this.getOwnerComponent().getModel();
            let oView = this.getView();
            let oAppModel = this.getOwnerComponent().getModel("appModel");

            oView.setBusy(true);

            oODataModel.read("/HeaderT('" + sID + "')", {
                urlParameters: {
                    "$expand": "items/supplier,status"
                },
                success: function (oData) {
                    let aItems = [];
                    if (oData.items) {
                        if (oData.items.results) {
                            aItems = oData.items.results;
                        } else if (Array.isArray(oData.items)) {
                            aItems = oData.items;
                        } else {
                            aItems = [oData.items];
                        }
                    }

                    let aMappedItems = aItems.map(i => ({
                        ID: i.ID,
                        productName: i.productName,
                        quantity: i.quantity,
                        price: i.price,
                        category: i.category,
                        supplierID: i.supplier ? i.supplier.ID : "",
                        supplierName: i.supplier ? i.supplier.name : ""
                    }));

                    let sMode = "Display";

                    let oJson = {
                        Mode: sMode,
                        Header: {
                            ID: oData.ID,
                            status_ID: oData.status_ID,
                            statusDesc: oData.statusDesc,
                            overallComments: oData.overallComments
                        },
                        Items: aMappedItems
                    };

                    oAppModel.setData(oJson);

                    oView.setBusy(false);

                }.bind(this),

                error: function (oError) {
                    oView.setBusy(false);
                    console.error(oError);
                    MessageBox.error("Failed to load data");
                }
            });
        },

        onAddItem: function () {
            let oModel = this.getOwnerComponent().getModel("appModel");
            let aItems = oModel.getProperty("/Items") || [];
            aItems.push({
                productName: "",
                quantity: "",
                price: "",
                category: "",
                supplierID: "",
                supplierName: ""
            });
            oModel.setProperty("/Items", aItems);
            MessageToast.show("Item added");
        },

        onDeleteItem: function () {
            let oTable = this.byId("itemTable");
            let oModel = this.getOwnerComponent().getModel("appModel");
            let aSelected = oTable.getSelectedItems();

            if (aSelected.length === 0) {
                MessageToast.show("Select at least one item");
                return;
            }

            let aItems = oModel.getProperty("/Items");
            let aIndexes = aSelected.map(item => oTable.indexOfItem(item));
            aIndexes.sort((a, b) => b - a).forEach(i => aItems.splice(i, 1));

            oModel.setProperty("/Items", aItems);
            MessageToast.show("Item(s) deleted");
        },

        onSupplierValueHelp: function (oEvent) {
            const oInput = oEvent.getSource();
            const oView = this.getView();
            this._supplierInput = oInput;

            if (!this._supplierDialog) {
                this._supplierDialog = sap.ui.xmlfragment(
                    oView.getId(),
                    "com.sap.headeritemui.view.fragments.SupplierValueHelp",
                    this
                );
                oView.addDependent(this._supplierDialog);

                const oModel = this.getOwnerComponent().getModel();
                const oSupplierModel = new sap.ui.model.json.JSONModel();
                oModel.read("/Supplier", {
                    success: function (oData) {
                        oSupplierModel.setData({ Suppliers: oData.results });
                    },
                    error: function () {
                        MessageToast.show("Failed to load suppliers");
                    }
                });
                this._supplierDialog.setModel(oSupplierModel, "supplierModel");
            }

            this._supplierDialog.open();
        },

        onSupplierSelect: function (oEvent) {
            const oSelectedItem = oEvent.getParameter("listItem");
            if (!oSelectedItem || !this._supplierInput) return;

            const supplierID = oSelectedItem.getDescription();
            const supplierName = oSelectedItem.getTitle();

            const oRowContext = this._supplierInput.getParent().getBindingContext("appModel");
            if (oRowContext) {
                oRowContext.setProperty("supplierID", supplierID);
                oRowContext.setProperty("supplierName", supplierName);
            }

            this._supplierDialog.close();
        },

        onNumberInputLiveChange: function (oEvent) {
            let oInput = oEvent.getSource();
            let sValue = oEvent.getParameter("value");
            let sCleanValue = sValue.replace(/[^0-9.]/g, "");
            let aParts = sCleanValue.split(".");
            if (aParts.length > 2) sCleanValue = aParts[0] + "." + aParts[1];
            oInput.setValue(sCleanValue);
            oInput.setValueState(sCleanValue && sCleanValue === sValue ? "None" : "Error");
        },

        onCancel: function () {
            this.getOwnerComponent().getRouter().navTo("RouteView1");
        },

        onEdit: function () {
            this.getView().getModel("appModel").setProperty("/Mode", "Edit");
        },

        onSaveDraft: function () {
            this._updateHeader("01");
        },

        onSubmit: function () {
            let oModel = this.getOwnerComponent().getModel("appModel");
            let aItems = oModel.getProperty("/Items") || [];
            if (!aItems || aItems.length === 0) {
                MessageBox.error("Add at least one item before submitting");
                return;
            }

            MessageBox.confirm("Are you sure you want to submit? Editing will be Disabled.", {
                onClose: function (sAction) {
                    if (sAction === MessageBox.Action.OK) {
                        this.getView()
                            .getModel("appModel")
                            .setProperty("/Mode", "Display");
                        this._updateHeader("02");
                    }
                }.bind(this)
            });
        },

        _updateHeader: async function (sStatus) {

            const oView = this.getView();
            const oAppModel = oView.getModel("appModel");
            const oHeader = oAppModel.getProperty("/Header");
            const aItems = oAppModel.getProperty("/Items") || [];
            const oModel = this.getOwnerComponent().getModel();

            oView.setBusy(true);

            const payload = {
                overallComments: oHeader.overallComments,
                status_ID: sStatus,
                items: aItems.map(item => ({
                    ID: item.ID,
                    productName: item.productName,
                    quantity: item.quantity,
                    price: item.price,
                    category: item.category,
                    supplier_ID: item.supplierID
                }))
            };


            if (!oHeader.ID) {

                oModel.create("/HeaderT", payload, {
                    success: function (oData) {

                        oView.setBusy(false);
                        MessageBox.success("Draft saved successfully", {
                            onClose: function () {
                                this.getOwnerComponent()
                                    .getRouter()
                                    .navTo("RouteDetail", {
                                        param1: oData.ID
                                    });
                            }.bind(this)
                        });

                    }.bind(this),

                    error: function (err) {
                        oView.setBusy(false);
                        console.error(err);
                    }
                });

            }
            else {
                try {
                    await new Promise((resolve, reject) => {
                        oModel.update(`/HeaderT('${oHeader.ID}')`, payload, {
                            success: resolve,
                            error: reject
                        });
                    });

                    oView.setBusy(false);

                    if (sStatus === "02") {
                        MessageToast.show("Submitted Successfully");
                        await this._triggerWorkflow(oHeader);
                    }

                    
                    if (sStatus === "01") {
                        MessageBox.success("Draft saved successfully", {
                            onClose: function () {
                                this.getOwnerComponent()
                                    .getRouter()
                                    .navTo("RouteView1");
                            }.bind(this)
                        });
                    } else {
                        this._loadData(oHeader.ID);
                    }

                } catch (err) {
                    oView.setBusy(false);
                    console.error(err);
                    MessageBox.error("Error updating header");
                }
            }
        },
        _triggerWorkflow: async function (oHeader) {
            const oModel = this.getOwnerComponent().getModel();
            try {
                await new Promise((resolve, reject) => {
                    oModel.callFunction("/triggerWorkflow", {
                        method: "POST",
                        urlParameters: {
                            ID: oHeader.ID,
                            comments: oHeader.overallComments || "",
                            status: "Submitted"
                        },
                        success: resolve,
                        error: reject
                    });
                });

                MessageToast.show("Workflow triggered successfully");
            } catch (err) {
                console.error(err);
                MessageBox.error("Workflow triggering failed");
            }
        },
        onNavBack: function () {
            this.getOwnerComponent()
                .getRouter()
                .navTo("RouteView1");
        }
    });
});