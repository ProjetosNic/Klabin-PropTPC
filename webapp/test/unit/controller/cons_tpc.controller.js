/*global QUnit*/

sap.ui.define([
	"zppindflorestal/consumotpc/controller/cons_tpc.controller"
], function (Controller) {
	"use strict";

	QUnit.module("cons_tpc Controller");

	QUnit.test("I should test the cons_tpc controller", function (assert) {
		var oAppController = new Controller();
		oAppController.onInit();
		assert.ok(oAppController);
	});

});
