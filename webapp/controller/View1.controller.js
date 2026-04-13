sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/m/MessageToast",
], (Controller, MessageToast) => {
    "use strict";

    return Controller.extend("com.sap.headeritemui.controller.View1", {
        onInit() {
        },
        onCreateButtonPress() {
            const oRouter = this.getOwnerComponent().getRouter();

            oRouter.navTo("RouteDetail", {
                param1: "NEW"
            });
        },
        onListItemPress: function (oEvent) {
            const oItem = oEvent.getSource();
            const oContext = oItem.getBindingContext();

            const sID = oContext.getProperty("ID");

            const oRouter = this.getOwnerComponent().getRouter();
            oRouter.navTo("RouteDetail", {
                param1: sID
            });
        }
    });
});