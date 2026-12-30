"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __exportStar = (this && this.__exportStar) || function(m, exports) {
    for (var p in m) if (p !== "default" && !Object.prototype.hasOwnProperty.call(exports, p)) __createBinding(exports, m, p);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.checkScenario = exports.checkMap = exports.assertScenario = exports.ScenarioError = exports.MAX_UNIT_COUNT = exports.MAX_CITY_SIZE = void 0;
__exportStar(require("./arrivals"), exports);
__exportStar(require("./Scenario"), exports);
var checks_1 = require("./checks");
Object.defineProperty(exports, "MAX_CITY_SIZE", { enumerable: true, get: function () { return checks_1.MAX_CITY_SIZE; } });
Object.defineProperty(exports, "MAX_UNIT_COUNT", { enumerable: true, get: function () { return checks_1.MAX_UNIT_COUNT; } });
Object.defineProperty(exports, "ScenarioError", { enumerable: true, get: function () { return checks_1.ScenarioError; } });
Object.defineProperty(exports, "assertScenario", { enumerable: true, get: function () { return checks_1.assertScenario; } });
Object.defineProperty(exports, "checkMap", { enumerable: true, get: function () { return checks_1.checkMap; } });
Object.defineProperty(exports, "checkScenario", { enumerable: true, get: function () { return checks_1.checkScenario; } });
__exportStar(require("./content"), exports);
__exportStar(require("./dates"), exports);
__exportStar(require("./fixedMap"), exports);
__exportStar(require("./placeOpening"), exports);
__exportStar(require("./scenarioRules"), exports);
//# sourceMappingURL=index.js.map