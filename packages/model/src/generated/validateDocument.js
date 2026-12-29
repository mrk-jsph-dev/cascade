// Generated from schema/cascade.schema.json by scripts/generate.mjs. Do not edit.
/* eslint-disable */
var __getOwnPropNames = Object.getOwnPropertyNames;
var __commonJS = (cb, mod) => function __require() {
  try {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  } catch (e) {
    throw mod = 0, e;
  }
};

// ../../node_modules/.pnpm/ajv@8.20.0/node_modules/ajv/dist/runtime/ucs2length.js
var require_ucs2length = __commonJS({
  "../../node_modules/.pnpm/ajv@8.20.0/node_modules/ajv/dist/runtime/ucs2length.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    function ucs2length(str) {
      const len = str.length;
      let length = 0;
      let pos = 0;
      let value;
      while (pos < len) {
        length++;
        value = str.charCodeAt(pos++);
        if (value >= 55296 && value <= 56319 && pos < len) {
          value = str.charCodeAt(pos);
          if ((value & 64512) === 56320)
            pos++;
        }
      }
      return length;
    }
    exports.default = ucs2length;
    ucs2length.code = 'require("ajv/dist/runtime/ucs2length").default';
  }
});

// validateDocument.standalone.js
var validate = validate52;
var validateDocument_standalone_default = validate52;
var schema19 = { "$schema": "https://json-schema.org/draft/2020-12/schema", "$id": "https://cascade.local/schema/cascade.architecture.v8.json", "type": "object", "additionalProperties": false, "required": ["format", "schemaVersion", "id", "name", "description", "style", "createdAt", "updatedAt", "createdWith", "nodes", "edges", "groups", "contracts", "pages", "implementation", "design"], "properties": { "format": { "const": "cascade.architecture" }, "schemaVersion": { "const": 8 }, "id": { "$ref": "#/$defs/Id" }, "name": { "$ref": "#/$defs/DisplayName" }, "description": { "$ref": "#/$defs/Description" }, "style": { "oneOf": [{ "$ref": "#/$defs/ArchitectureStyle" }, { "type": "null" }] }, "createdAt": { "$ref": "#/$defs/Timestamp" }, "updatedAt": { "$ref": "#/$defs/Timestamp" }, "createdWith": { "$ref": "#/$defs/CreatedWith" }, "nodes": { "type": "array", "maxItems": 100, "items": { "$ref": "#/$defs/Node" } }, "edges": { "type": "array", "maxItems": 300, "items": { "$ref": "#/$defs/Edge" } }, "groups": { "type": "array", "maxItems": 50, "items": { "$ref": "#/$defs/Group" } }, "contracts": { "type": "array", "maxItems": 200, "items": { "$ref": "#/$defs/Contract" } }, "pages": { "type": "array", "maxItems": 20, "items": { "$ref": "#/$defs/Page" } }, "simulation": { "$ref": "#/$defs/Simulation" }, "implementation": { "$ref": "#/$defs/Implementation" }, "design": { "$ref": "#/$defs/Design" } }, "$defs": { "Id": { "type": "string", "pattern": "^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$" }, "DisplayName": { "type": "string", "minLength": 1, "maxLength": 80, "pattern": "^[^\\u0000-\\u001f\\u007f]+$" }, "Description": { "type": "string", "maxLength": 2e3, "pattern": "^[^\\u0000-\\u0008\\u000b\\u000c\\u000e-\\u001f\\u007f]*$" }, "Slug": { "type": "string", "maxLength": 40, "pattern": "^[a-z][a-z0-9]*(-[a-z0-9]+)*$" }, "Identifier": { "type": "string", "pattern": "^[A-Za-z][A-Za-z0-9]{0,63}$" }, "Timestamp": { "type": "string", "pattern": "^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(\\.\\d{1,3})?Z$" }, "VersionString": { "type": "string", "maxLength": 64, "pattern": "^\\d+\\.\\d+\\.\\d+(-[0-9A-Za-z.-]+)?(\\+[0-9A-Za-z.-]+)?$" }, "Probability": { "type": "number", "minimum": 0, "maximum": 1 }, "Rate": { "type": "number", "minimum": 0, "maximum": 1e5 }, "DurationMs": { "type": "integer", "minimum": 0, "maximum": 36e5 }, "DurationUs": { "type": "integer", "minimum": 0, "maximum": 36e8 }, "ArchitectureStyle": { "type": "string", "enum": ["event-driven", "microservices", "modular-monolith"] }, "CreatedWith": { "type": "object", "additionalProperties": false, "required": ["app", "engine"], "properties": { "app": { "$ref": "#/$defs/VersionString" }, "engine": { "$ref": "#/$defs/VersionString" } } }, "Distribution": { "type": "object", "discriminator": { "propertyName": "type" }, "oneOf": [{ "$ref": "#/$defs/FixedDistribution" }, { "$ref": "#/$defs/UniformDistribution" }, { "$ref": "#/$defs/LogNormalDistribution" }] }, "FixedDistribution": { "type": "object", "additionalProperties": false, "required": ["type", "valueUs"], "properties": { "type": { "const": "fixed" }, "valueUs": { "$ref": "#/$defs/DurationUs" } } }, "UniformDistribution": { "type": "object", "additionalProperties": false, "required": ["type", "minUs", "maxUs"], "properties": { "type": { "const": "uniform" }, "minUs": { "$ref": "#/$defs/DurationUs" }, "maxUs": { "$ref": "#/$defs/DurationUs" } } }, "LogNormalDistribution": { "type": "object", "additionalProperties": false, "required": ["type", "p50Us", "p99Us"], "properties": { "type": { "const": "lognormal" }, "p50Us": { "$ref": "#/$defs/DurationUs" }, "p99Us": { "$ref": "#/$defs/DurationUs" } } }, "Resilience": { "type": "object", "additionalProperties": false, "required": ["timeoutMs", "retry", "circuitBreaker"], "properties": { "timeoutMs": { "type": "integer", "minimum": 1, "maximum": 6e5 }, "retry": { "$ref": "#/$defs/RetryPolicy" }, "circuitBreaker": { "$ref": "#/$defs/CircuitBreakerPolicy" } } }, "RetryPolicy": { "type": "object", "additionalProperties": false, "required": ["enabled", "maxAttempts", "backoff", "initialMs", "maxMs", "jitter"], "properties": { "enabled": { "type": "boolean" }, "maxAttempts": { "type": "integer", "minimum": 1, "maximum": 10 }, "backoff": { "type": "string", "enum": ["fixed", "exponential"] }, "initialMs": { "$ref": "#/$defs/DurationMs" }, "maxMs": { "$ref": "#/$defs/DurationMs" }, "jitter": { "type": "boolean" } } }, "CircuitBreakerPolicy": { "type": "object", "additionalProperties": false, "required": ["enabled", "failureRatio", "minThroughput", "windowMs", "breakMs"], "properties": { "enabled": { "type": "boolean" }, "failureRatio": { "$ref": "#/$defs/Probability" }, "minThroughput": { "type": "integer", "minimum": 1, "maximum": 1e4 }, "windowMs": { "type": "integer", "minimum": 100, "maximum": 36e5 }, "breakMs": { "type": "integer", "minimum": 100, "maximum": 36e5 } } }, "Operation": { "type": "object", "additionalProperties": false, "required": ["id", "name", "trigger", "steps"], "properties": { "id": { "$ref": "#/$defs/Id" }, "name": { "$ref": "#/$defs/Identifier" }, "trigger": { "$ref": "#/$defs/OperationTrigger" }, "steps": { "type": "array", "maxItems": 32, "items": { "$ref": "#/$defs/OperationStep" } } } }, "OperationTrigger": { "type": "object", "discriminator": { "propertyName": "type" }, "oneOf": [{ "$ref": "#/$defs/HttpTrigger" }, { "$ref": "#/$defs/MessageTrigger" }] }, "HttpTrigger": { "type": "object", "additionalProperties": false, "required": ["type", "method", "path"], "properties": { "type": { "const": "http" }, "method": { "type": "string", "enum": ["GET", "POST", "PUT", "PATCH", "DELETE"] }, "path": { "type": "string", "maxLength": 200, "pattern": "^/[A-Za-z0-9/_{}.-]*$" }, "requestContractId": { "$ref": "#/$defs/Id" }, "responseContractId": { "$ref": "#/$defs/Id" } } }, "MessageTrigger": { "type": "object", "additionalProperties": false, "required": ["type", "edgeId", "contractId"], "properties": { "type": { "const": "message" }, "edgeId": { "$ref": "#/$defs/Id" }, "contractId": { "$ref": "#/$defs/Id" } } }, "OperationStep": { "type": "object", "discriminator": { "propertyName": "type" }, "oneOf": [{ "$ref": "#/$defs/CallStep" }, { "$ref": "#/$defs/PublishStep" }, { "$ref": "#/$defs/QueryStep" }, { "$ref": "#/$defs/CacheGetStep" }, { "$ref": "#/$defs/CacheSetStep" }] }, "CallStep": { "type": "object", "additionalProperties": false, "required": ["type", "edgeId"], "properties": { "type": { "const": "call" }, "edgeId": { "$ref": "#/$defs/Id" }, "operationId": { "$ref": "#/$defs/Id" } } }, "PublishStep": { "type": "object", "additionalProperties": false, "required": ["type", "edgeId", "contractId", "delivery"], "properties": { "type": { "const": "publish" }, "edgeId": { "$ref": "#/$defs/Id" }, "contractId": { "$ref": "#/$defs/Id" }, "delivery": { "type": "string", "enum": ["direct", "transactional-outbox"] } } }, "QueryStep": { "type": "object", "additionalProperties": false, "required": ["type", "edgeId", "mode"], "properties": { "type": { "const": "query" }, "edgeId": { "$ref": "#/$defs/Id" }, "mode": { "type": "string", "enum": ["read", "write"] } } }, "CacheGetStep": { "type": "object", "additionalProperties": false, "required": ["type", "edgeId"], "properties": { "type": { "const": "cacheGet" }, "edgeId": { "$ref": "#/$defs/Id" } } }, "CacheSetStep": { "type": "object", "additionalProperties": false, "required": ["type", "edgeId"], "properties": { "type": { "const": "cacheSet" }, "edgeId": { "$ref": "#/$defs/Id" } } }, "Node": { "type": "object", "discriminator": { "propertyName": "kind" }, "oneOf": [{ "$ref": "#/$defs/TrafficSourceNode" }, { "$ref": "#/$defs/GatewayNode" }, { "$ref": "#/$defs/ServiceNode" }, { "$ref": "#/$defs/WorkerNode" }, { "$ref": "#/$defs/BrokerNode" }, { "$ref": "#/$defs/DatabaseNode" }, { "$ref": "#/$defs/CacheNode" }, { "$ref": "#/$defs/ExternalNode" }, { "$ref": "#/$defs/WebAppNode" }, { "$ref": "#/$defs/MobileAppNode" }, { "$ref": "#/$defs/FunctionNode" }, { "$ref": "#/$defs/IdentityProviderNode" }, { "$ref": "#/$defs/ObjectStorageNode" }, { "$ref": "#/$defs/CdnNode" }, { "$ref": "#/$defs/ModelProviderNode" }, { "$ref": "#/$defs/ModelGatewayNode" }, { "$ref": "#/$defs/VectorIndexNode" }, { "$ref": "#/$defs/AgentNode" }, { "$ref": "#/$defs/ToolServerNode" }, { "$ref": "#/$defs/CustomNode" }] }, "NodeKind": { "type": "string", "enum": ["trafficSource", "gateway", "service", "worker", "broker", "database", "cache", "external", "webApp", "mobileApp", "function", "identityProvider", "objectStorage", "cdn", "modelProvider", "modelGateway", "vectorIndex", "agent", "toolServer", "custom"] }, "TrafficSourceNode": { "type": "object", "additionalProperties": false, "required": ["kind", "id", "name", "slug", "spec"], "properties": { "kind": { "const": "trafficSource" }, "id": { "$ref": "#/$defs/Id" }, "name": { "$ref": "#/$defs/DisplayName" }, "slug": { "$ref": "#/$defs/Slug" }, "groupId": { "$ref": "#/$defs/Id" }, "color": { "$ref": "#/$defs/ColorToken" }, "style": { "$ref": "#/$defs/LabelStyle" }, "spec": { "$ref": "#/$defs/TrafficSourceSpec" }, "sim": { "$ref": "#/$defs/EmptySim" } } }, "TrafficSourceSpec": { "type": "object", "additionalProperties": false, "properties": { "operationId": { "$ref": "#/$defs/Id" } } }, "EmptySim": { "type": "object", "additionalProperties": false, "properties": {} }, "GatewayNode": { "type": "object", "additionalProperties": false, "required": ["kind", "id", "name", "slug", "spec"], "properties": { "kind": { "const": "gateway" }, "id": { "$ref": "#/$defs/Id" }, "name": { "$ref": "#/$defs/DisplayName" }, "slug": { "$ref": "#/$defs/Slug" }, "groupId": { "$ref": "#/$defs/Id" }, "color": { "$ref": "#/$defs/ColorToken" }, "style": { "$ref": "#/$defs/LabelStyle" }, "spec": { "$ref": "#/$defs/GatewaySpec" }, "sim": { "$ref": "#/$defs/LatencySim" } } }, "GatewaySpec": { "type": "object", "additionalProperties": false, "properties": { "rateLimit": { "$ref": "#/$defs/RateLimit" } } }, "RateLimit": { "type": "object", "additionalProperties": false, "required": ["permitsPerSecond", "burst"], "properties": { "permitsPerSecond": { "type": "integer", "minimum": 1, "maximum": 1e5 }, "burst": { "type": "integer", "minimum": 0, "maximum": 1e5 } } }, "LatencySim": { "type": "object", "additionalProperties": false, "required": ["latency"], "properties": { "latency": { "$ref": "#/$defs/Distribution" } } }, "ServiceNode": { "type": "object", "additionalProperties": false, "required": ["kind", "id", "name", "slug", "spec"], "properties": { "kind": { "const": "service" }, "id": { "$ref": "#/$defs/Id" }, "name": { "$ref": "#/$defs/DisplayName" }, "slug": { "$ref": "#/$defs/Slug" }, "groupId": { "$ref": "#/$defs/Id" }, "color": { "$ref": "#/$defs/ColorToken" }, "style": { "$ref": "#/$defs/LabelStyle" }, "spec": { "$ref": "#/$defs/ServiceSpec" }, "sim": { "$ref": "#/$defs/ProcessingSim" } } }, "ServiceSpec": { "type": "object", "additionalProperties": false, "required": ["operations"], "properties": { "replicas": { "type": "integer", "minimum": 1, "maximum": 50 }, "concurrency": { "type": "integer", "minimum": 1, "maximum": 1024 }, "queueCapacity": { "type": "integer", "minimum": 0, "maximum": 1e5 }, "operations": { "type": "array", "maxItems": 32, "items": { "$ref": "#/$defs/Operation" } }, "resilience": { "$ref": "#/$defs/Resilience" } } }, "ProcessingSim": { "type": "object", "additionalProperties": false, "required": ["processingTime", "errorProbability"], "properties": { "processingTime": { "$ref": "#/$defs/Distribution" }, "errorProbability": { "$ref": "#/$defs/Probability" } } }, "WorkerNode": { "type": "object", "additionalProperties": false, "required": ["kind", "id", "name", "slug", "spec"], "properties": { "kind": { "const": "worker" }, "id": { "$ref": "#/$defs/Id" }, "name": { "$ref": "#/$defs/DisplayName" }, "slug": { "$ref": "#/$defs/Slug" }, "groupId": { "$ref": "#/$defs/Id" }, "color": { "$ref": "#/$defs/ColorToken" }, "style": { "$ref": "#/$defs/LabelStyle" }, "spec": { "$ref": "#/$defs/WorkerSpec" }, "sim": { "$ref": "#/$defs/ProcessingSim" } } }, "WorkerSpec": { "type": "object", "additionalProperties": false, "required": ["operations"], "properties": { "replicas": { "type": "integer", "minimum": 1, "maximum": 50 }, "concurrency": { "type": "integer", "minimum": 1, "maximum": 1024 }, "operations": { "type": "array", "maxItems": 32, "items": { "$ref": "#/$defs/Operation" } }, "resilience": { "$ref": "#/$defs/Resilience" } } }, "BrokerNode": { "type": "object", "additionalProperties": false, "required": ["kind", "id", "name", "slug", "spec"], "properties": { "kind": { "const": "broker" }, "id": { "$ref": "#/$defs/Id" }, "name": { "$ref": "#/$defs/DisplayName" }, "slug": { "$ref": "#/$defs/Slug" }, "groupId": { "$ref": "#/$defs/Id" }, "color": { "$ref": "#/$defs/ColorToken" }, "style": { "$ref": "#/$defs/LabelStyle" }, "spec": { "$ref": "#/$defs/BrokerSpec" }, "sim": { "$ref": "#/$defs/BrokerSim" } } }, "BrokerSpec": { "type": "object", "additionalProperties": false, "required": ["delivery", "ordering", "channels"], "properties": { "delivery": { "const": "at-least-once" }, "ordering": { "type": "string", "enum": ["none", "per-key"] }, "channels": { "type": "array", "minItems": 1, "maxItems": 32, "items": { "$ref": "#/$defs/Channel" } } } }, "Channel": { "type": "object", "additionalProperties": false, "required": ["id", "name", "type", "maxDeliveries", "deadLetter"], "properties": { "id": { "$ref": "#/$defs/Id" }, "name": { "type": "string", "maxLength": 64, "pattern": "^[a-z][a-z0-9]*([.-][a-z0-9]+)*$" }, "type": { "type": "string", "enum": ["queue", "topic"] }, "capacity": { "type": "integer", "minimum": 1, "maximum": 1e6 }, "overflow": { "type": "string", "enum": ["reject", "drop-oldest"] }, "maxDeliveries": { "type": "integer", "minimum": 1, "maximum": 100 }, "deadLetter": { "type": "boolean" } } }, "BrokerSim": { "type": "object", "additionalProperties": false, "required": ["deliveryLatency"], "properties": { "deliveryLatency": { "$ref": "#/$defs/Distribution" } } }, "DatabaseNode": { "type": "object", "additionalProperties": false, "required": ["kind", "id", "name", "slug", "spec"], "properties": { "kind": { "const": "database" }, "id": { "$ref": "#/$defs/Id" }, "name": { "$ref": "#/$defs/DisplayName" }, "slug": { "$ref": "#/$defs/Slug" }, "groupId": { "$ref": "#/$defs/Id" }, "color": { "$ref": "#/$defs/ColorToken" }, "style": { "$ref": "#/$defs/LabelStyle" }, "spec": { "$ref": "#/$defs/DatabaseSpec" }, "sim": { "$ref": "#/$defs/DatabaseSim" } } }, "DatabaseSpec": { "type": "object", "additionalProperties": false, "required": ["family"], "properties": { "family": { "type": "string", "enum": ["postgresql", "sqlserver"] }, "poolSize": { "type": "integer", "minimum": 1, "maximum": 1e3 } } }, "DatabaseSim": { "type": "object", "additionalProperties": false, "required": ["readLatency", "writeLatency"], "properties": { "readLatency": { "$ref": "#/$defs/Distribution" }, "writeLatency": { "$ref": "#/$defs/Distribution" } } }, "CacheNode": { "type": "object", "additionalProperties": false, "required": ["kind", "id", "name", "slug", "spec"], "properties": { "kind": { "const": "cache" }, "id": { "$ref": "#/$defs/Id" }, "name": { "$ref": "#/$defs/DisplayName" }, "slug": { "$ref": "#/$defs/Slug" }, "groupId": { "$ref": "#/$defs/Id" }, "color": { "$ref": "#/$defs/ColorToken" }, "style": { "$ref": "#/$defs/LabelStyle" }, "spec": { "$ref": "#/$defs/CacheSpec" }, "sim": { "$ref": "#/$defs/CacheSim" } } }, "CacheSpec": { "type": "object", "additionalProperties": false, "required": ["family"], "properties": { "family": { "const": "redis-compatible" }, "ttlMs": { "type": "integer", "minimum": 1, "maximum": 6048e5 } } }, "CacheSim": { "type": "object", "additionalProperties": false, "required": ["latency", "hitProbability"], "properties": { "latency": { "$ref": "#/$defs/Distribution" }, "hitProbability": { "$ref": "#/$defs/Probability" } } }, "ExternalNode": { "type": "object", "additionalProperties": false, "required": ["kind", "id", "name", "slug", "spec"], "properties": { "kind": { "const": "external" }, "id": { "$ref": "#/$defs/Id" }, "name": { "$ref": "#/$defs/DisplayName" }, "slug": { "$ref": "#/$defs/Slug" }, "groupId": { "$ref": "#/$defs/Id" }, "color": { "$ref": "#/$defs/ColorToken" }, "style": { "$ref": "#/$defs/LabelStyle" }, "spec": { "$ref": "#/$defs/ExternalSpec" }, "sim": { "$ref": "#/$defs/ExternalSim" } } }, "ExternalSpec": { "type": "object", "additionalProperties": false, "required": ["baseUrlEnvVar"], "properties": { "baseUrlEnvVar": { "type": "string", "pattern": "^[A-Z][A-Z0-9_]{0,63}$" } } }, "ExternalSim": { "type": "object", "additionalProperties": false, "required": ["latency", "errorProbability"], "properties": { "latency": { "$ref": "#/$defs/Distribution" }, "errorProbability": { "$ref": "#/$defs/Probability" } } }, "WebAppNode": { "type": "object", "additionalProperties": false, "required": ["kind", "id", "name", "slug", "spec"], "properties": { "kind": { "const": "webApp" }, "id": { "$ref": "#/$defs/Id" }, "name": { "$ref": "#/$defs/DisplayName" }, "slug": { "$ref": "#/$defs/Slug" }, "groupId": { "$ref": "#/$defs/Id" }, "color": { "$ref": "#/$defs/ColorToken" }, "style": { "$ref": "#/$defs/LabelStyle" }, "spec": { "$ref": "#/$defs/EmptySpec" }, "sim": { "$ref": "#/$defs/EmptySim" } } }, "MobileAppNode": { "type": "object", "additionalProperties": false, "required": ["kind", "id", "name", "slug", "spec"], "properties": { "kind": { "const": "mobileApp" }, "id": { "$ref": "#/$defs/Id" }, "name": { "$ref": "#/$defs/DisplayName" }, "slug": { "$ref": "#/$defs/Slug" }, "groupId": { "$ref": "#/$defs/Id" }, "color": { "$ref": "#/$defs/ColorToken" }, "style": { "$ref": "#/$defs/LabelStyle" }, "spec": { "$ref": "#/$defs/EmptySpec" }, "sim": { "$ref": "#/$defs/EmptySim" } } }, "FunctionNode": { "type": "object", "additionalProperties": false, "required": ["kind", "id", "name", "slug", "spec"], "properties": { "kind": { "const": "function" }, "id": { "$ref": "#/$defs/Id" }, "name": { "$ref": "#/$defs/DisplayName" }, "slug": { "$ref": "#/$defs/Slug" }, "groupId": { "$ref": "#/$defs/Id" }, "color": { "$ref": "#/$defs/ColorToken" }, "style": { "$ref": "#/$defs/LabelStyle" }, "spec": { "$ref": "#/$defs/EmptySpec" }, "sim": { "$ref": "#/$defs/EmptySim" } } }, "IdentityProviderNode": { "type": "object", "additionalProperties": false, "required": ["kind", "id", "name", "slug", "spec"], "properties": { "kind": { "const": "identityProvider" }, "id": { "$ref": "#/$defs/Id" }, "name": { "$ref": "#/$defs/DisplayName" }, "slug": { "$ref": "#/$defs/Slug" }, "groupId": { "$ref": "#/$defs/Id" }, "color": { "$ref": "#/$defs/ColorToken" }, "style": { "$ref": "#/$defs/LabelStyle" }, "spec": { "$ref": "#/$defs/EmptySpec" }, "sim": { "$ref": "#/$defs/EmptySim" } } }, "ObjectStorageNode": { "type": "object", "additionalProperties": false, "required": ["kind", "id", "name", "slug", "spec"], "properties": { "kind": { "const": "objectStorage" }, "id": { "$ref": "#/$defs/Id" }, "name": { "$ref": "#/$defs/DisplayName" }, "slug": { "$ref": "#/$defs/Slug" }, "groupId": { "$ref": "#/$defs/Id" }, "color": { "$ref": "#/$defs/ColorToken" }, "style": { "$ref": "#/$defs/LabelStyle" }, "spec": { "$ref": "#/$defs/EmptySpec" }, "sim": { "$ref": "#/$defs/EmptySim" } } }, "CdnNode": { "type": "object", "additionalProperties": false, "required": ["kind", "id", "name", "slug", "spec"], "properties": { "kind": { "const": "cdn" }, "id": { "$ref": "#/$defs/Id" }, "name": { "$ref": "#/$defs/DisplayName" }, "slug": { "$ref": "#/$defs/Slug" }, "groupId": { "$ref": "#/$defs/Id" }, "color": { "$ref": "#/$defs/ColorToken" }, "style": { "$ref": "#/$defs/LabelStyle" }, "spec": { "$ref": "#/$defs/EmptySpec" }, "sim": { "$ref": "#/$defs/EmptySim" } } }, "ModelProviderNode": { "type": "object", "additionalProperties": false, "required": ["kind", "id", "name", "slug", "spec"], "properties": { "kind": { "const": "modelProvider" }, "id": { "$ref": "#/$defs/Id" }, "name": { "$ref": "#/$defs/DisplayName" }, "slug": { "$ref": "#/$defs/Slug" }, "groupId": { "$ref": "#/$defs/Id" }, "color": { "$ref": "#/$defs/ColorToken" }, "style": { "$ref": "#/$defs/LabelStyle" }, "spec": { "$ref": "#/$defs/EmptySpec" }, "sim": { "$ref": "#/$defs/EmptySim" } } }, "ModelGatewayNode": { "type": "object", "additionalProperties": false, "required": ["kind", "id", "name", "slug", "spec"], "properties": { "kind": { "const": "modelGateway" }, "id": { "$ref": "#/$defs/Id" }, "name": { "$ref": "#/$defs/DisplayName" }, "slug": { "$ref": "#/$defs/Slug" }, "groupId": { "$ref": "#/$defs/Id" }, "color": { "$ref": "#/$defs/ColorToken" }, "style": { "$ref": "#/$defs/LabelStyle" }, "spec": { "$ref": "#/$defs/EmptySpec" }, "sim": { "$ref": "#/$defs/EmptySim" } } }, "VectorIndexNode": { "type": "object", "additionalProperties": false, "required": ["kind", "id", "name", "slug", "spec"], "properties": { "kind": { "const": "vectorIndex" }, "id": { "$ref": "#/$defs/Id" }, "name": { "$ref": "#/$defs/DisplayName" }, "slug": { "$ref": "#/$defs/Slug" }, "groupId": { "$ref": "#/$defs/Id" }, "color": { "$ref": "#/$defs/ColorToken" }, "style": { "$ref": "#/$defs/LabelStyle" }, "spec": { "$ref": "#/$defs/EmptySpec" }, "sim": { "$ref": "#/$defs/EmptySim" } } }, "AgentNode": { "type": "object", "additionalProperties": false, "required": ["kind", "id", "name", "slug", "spec"], "properties": { "kind": { "const": "agent" }, "id": { "$ref": "#/$defs/Id" }, "name": { "$ref": "#/$defs/DisplayName" }, "slug": { "$ref": "#/$defs/Slug" }, "groupId": { "$ref": "#/$defs/Id" }, "color": { "$ref": "#/$defs/ColorToken" }, "style": { "$ref": "#/$defs/LabelStyle" }, "spec": { "$ref": "#/$defs/EmptySpec" }, "sim": { "$ref": "#/$defs/EmptySim" } } }, "ToolServerNode": { "type": "object", "additionalProperties": false, "required": ["kind", "id", "name", "slug", "spec"], "properties": { "kind": { "const": "toolServer" }, "id": { "$ref": "#/$defs/Id" }, "name": { "$ref": "#/$defs/DisplayName" }, "slug": { "$ref": "#/$defs/Slug" }, "groupId": { "$ref": "#/$defs/Id" }, "color": { "$ref": "#/$defs/ColorToken" }, "style": { "$ref": "#/$defs/LabelStyle" }, "spec": { "$ref": "#/$defs/EmptySpec" }, "sim": { "$ref": "#/$defs/EmptySim" } } }, "CustomNode": { "type": "object", "additionalProperties": false, "required": ["kind", "id", "name", "slug", "spec"], "properties": { "kind": { "const": "custom" }, "id": { "$ref": "#/$defs/Id" }, "name": { "$ref": "#/$defs/DisplayName" }, "slug": { "$ref": "#/$defs/Slug" }, "groupId": { "$ref": "#/$defs/Id" }, "color": { "$ref": "#/$defs/ColorToken" }, "style": { "$ref": "#/$defs/LabelStyle" }, "spec": { "$ref": "#/$defs/CustomSpec" }, "sim": { "$ref": "#/$defs/EmptySim" } } }, "CustomSpec": { "type": "object", "additionalProperties": false, "required": ["icon"], "properties": { "label": { "$ref": "#/$defs/DisplayName" }, "icon": { "$ref": "#/$defs/CustomIcon" } } }, "CustomIcon": { "type": "string", "enum": ["box", "cpu", "database", "file", "globe", "lock", "search", "user", "bell", "chart"] }, "ColorToken": { "type": "string", "enum": ["slate", "green", "blue", "amber", "red", "violet", "orange", "lime", "teal", "cyan", "indigo", "pink"] }, "Edge": { "type": "object", "discriminator": { "propertyName": "kind" }, "oneOf": [{ "$ref": "#/$defs/HttpEdge" }, { "$ref": "#/$defs/PublishEdge" }, { "$ref": "#/$defs/ConsumeEdge" }, { "$ref": "#/$defs/PersistenceEdge" }, { "$ref": "#/$defs/CacheEdge" }, { "$ref": "#/$defs/DraftEdge" }, { "$ref": "#/$defs/UsesEdge" }] }, "EdgeKind": { "type": "string", "enum": ["http", "publish", "consume", "persistence", "cache"] }, "NodeEndpoint": { "type": "object", "additionalProperties": false, "required": ["nodeId"], "properties": { "nodeId": { "$ref": "#/$defs/Id" } } }, "ChannelEndpoint": { "type": "object", "additionalProperties": false, "required": ["nodeId", "channelId"], "properties": { "nodeId": { "$ref": "#/$defs/Id" }, "channelId": { "$ref": "#/$defs/Id" } } }, "EdgeSim": { "type": "object", "additionalProperties": false, "properties": { "networkLatency": { "$ref": "#/$defs/Distribution" }, "dropProbability": { "$ref": "#/$defs/Probability" } } }, "EmptySpec": { "type": "object", "additionalProperties": false, "properties": {} }, "HttpEdge": { "type": "object", "additionalProperties": false, "required": ["kind", "id", "source", "target", "spec"], "properties": { "kind": { "const": "http" }, "id": { "$ref": "#/$defs/Id" }, "source": { "$ref": "#/$defs/NodeEndpoint" }, "target": { "$ref": "#/$defs/NodeEndpoint" }, "spec": { "$ref": "#/$defs/HttpEdgeSpec" }, "sim": { "$ref": "#/$defs/EdgeSim" } } }, "HttpEdgeSpec": { "type": "object", "additionalProperties": false, "properties": { "timeoutMs": { "type": "integer", "minimum": 1, "maximum": 6e5 } } }, "PublishEdge": { "type": "object", "additionalProperties": false, "required": ["kind", "id", "source", "target", "spec"], "properties": { "kind": { "const": "publish" }, "id": { "$ref": "#/$defs/Id" }, "source": { "$ref": "#/$defs/NodeEndpoint" }, "target": { "$ref": "#/$defs/ChannelEndpoint" }, "spec": { "$ref": "#/$defs/EmptySpec" }, "sim": { "$ref": "#/$defs/EdgeSim" } } }, "ConsumeEdge": { "type": "object", "additionalProperties": false, "required": ["kind", "id", "source", "target", "spec"], "properties": { "kind": { "const": "consume" }, "id": { "$ref": "#/$defs/Id" }, "source": { "$ref": "#/$defs/ChannelEndpoint" }, "target": { "$ref": "#/$defs/NodeEndpoint" }, "spec": { "$ref": "#/$defs/ConsumeEdgeSpec" }, "sim": { "$ref": "#/$defs/EdgeSim" } } }, "ConsumeEdgeSpec": { "type": "object", "additionalProperties": false, "required": ["idempotency"], "properties": { "idempotency": { "type": "string", "enum": ["none", "inbox"] } } }, "PersistenceEdge": { "type": "object", "additionalProperties": false, "required": ["kind", "id", "source", "target", "spec"], "properties": { "kind": { "const": "persistence" }, "id": { "$ref": "#/$defs/Id" }, "source": { "$ref": "#/$defs/NodeEndpoint" }, "target": { "$ref": "#/$defs/NodeEndpoint" }, "spec": { "$ref": "#/$defs/EmptySpec" }, "sim": { "$ref": "#/$defs/EdgeSim" } } }, "CacheEdge": { "type": "object", "additionalProperties": false, "required": ["kind", "id", "source", "target", "spec"], "properties": { "kind": { "const": "cache" }, "id": { "$ref": "#/$defs/Id" }, "source": { "$ref": "#/$defs/NodeEndpoint" }, "target": { "$ref": "#/$defs/NodeEndpoint" }, "spec": { "$ref": "#/$defs/EmptySpec" }, "sim": { "$ref": "#/$defs/EdgeSim" } } }, "DraftEdge": { "type": "object", "additionalProperties": false, "required": ["kind", "id", "source", "target", "spec"], "properties": { "kind": { "const": "draft" }, "id": { "$ref": "#/$defs/Id" }, "source": { "$ref": "#/$defs/NodeEndpoint" }, "target": { "$ref": "#/$defs/NodeEndpoint" }, "spec": { "$ref": "#/$defs/DraftEdgeSpec" } } }, "DraftEdgeSpec": { "type": "object", "additionalProperties": false, "properties": { "intent": { "$ref": "#/$defs/Statement" } } }, "UsesEdge": { "type": "object", "additionalProperties": false, "required": ["kind", "id", "source", "target", "spec"], "properties": { "kind": { "const": "uses" }, "id": { "$ref": "#/$defs/Id" }, "source": { "$ref": "#/$defs/NodeEndpoint" }, "target": { "$ref": "#/$defs/NodeEndpoint" }, "spec": { "$ref": "#/$defs/UsesEdgeSpec" } } }, "UsesEdgeSpec": { "type": "object", "additionalProperties": false, "properties": { "description": { "$ref": "#/$defs/Statement" } } }, "Group": { "type": "object", "additionalProperties": false, "required": ["id", "name"], "properties": { "id": { "$ref": "#/$defs/Id" }, "name": { "$ref": "#/$defs/DisplayName" }, "linkPageId": { "$ref": "#/$defs/Id" }, "style": { "$ref": "#/$defs/ShapeStyle" } } }, "Contract": { "type": "object", "additionalProperties": false, "required": ["id", "name", "kind", "version", "fields"], "properties": { "id": { "$ref": "#/$defs/Id" }, "name": { "$ref": "#/$defs/Identifier" }, "kind": { "type": "string", "enum": ["request", "response", "message", "entity"] }, "version": { "type": "integer", "minimum": 1, "maximum": 1e3 }, "fields": { "type": "array", "maxItems": 64, "items": { "$ref": "#/$defs/ContractField" } } } }, "ContractField": { "type": "object", "additionalProperties": false, "required": ["name", "type", "list", "required"], "properties": { "name": { "$ref": "#/$defs/Identifier" }, "type": { "type": "string", "enum": ["string", "int", "long", "decimal", "bool", "datetime", "guid", "ref"] }, "refContractId": { "$ref": "#/$defs/Id" }, "list": { "type": "boolean" }, "required": { "type": "boolean" } } }, "Page": { "type": "object", "additionalProperties": false, "required": ["id", "name", "layout", "annotations"], "properties": { "id": { "$ref": "#/$defs/Id" }, "name": { "$ref": "#/$defs/DisplayName" }, "layout": { "$ref": "#/$defs/Layout" }, "annotations": { "type": "array", "maxItems": 200, "items": { "$ref": "#/$defs/Annotation" } } } }, "ItemWidth": { "type": "integer", "minimum": 120, "maximum": 2e3 }, "ItemHeight": { "type": "integer", "minimum": 48, "maximum": 2e3 }, "Layer": { "type": "integer", "minimum": -1e3, "maximum": 1e3 }, "AnnotationShape": { "type": "string", "enum": ["rectangle", "ellipse", "diamond", "text", "note", "arrow", "draw"] }, "Point": { "type": "object", "additionalProperties": false, "required": ["x", "y"], "properties": { "x": { "$ref": "#/$defs/Coordinate" }, "y": { "$ref": "#/$defs/Coordinate" } } }, "Annotation": { "type": "object", "additionalProperties": false, "required": ["id", "shape", "text"], "properties": { "id": { "$ref": "#/$defs/Id" }, "shape": { "$ref": "#/$defs/AnnotationShape" }, "x": { "$ref": "#/$defs/Coordinate" }, "y": { "$ref": "#/$defs/Coordinate" }, "width": { "type": "integer", "minimum": 8, "maximum": 1e4 }, "height": { "type": "integer", "minimum": 8, "maximum": 1e4 }, "points": { "type": "array", "maxItems": 256, "items": { "$ref": "#/$defs/Point" } }, "start": { "$ref": "#/$defs/ArrowEnd" }, "end": { "$ref": "#/$defs/ArrowEnd" }, "text": { "$ref": "#/$defs/AnnotationText" }, "color": { "$ref": "#/$defs/ColorToken" }, "style": { "$ref": "#/$defs/ShapeStyle" }, "layer": { "$ref": "#/$defs/Layer" }, "groupId": { "$ref": "#/$defs/Id" }, "includeInPlan": { "type": "boolean" }, "linkPageId": { "$ref": "#/$defs/Id" } } }, "ArrowEnd": { "type": "object", "additionalProperties": false, "required": ["kind", "id"], "properties": { "kind": { "type": "string", "enum": ["component", "shape", "service", "stage", "group"] }, "id": { "$ref": "#/$defs/Id" } } }, "LabelStyle": { "type": "object", "additionalProperties": false, "properties": { "fontSize": { "$ref": "#/$defs/FontSize" }, "fontFamily": { "$ref": "#/$defs/FontFamily" }, "bold": { "type": "boolean" }, "italic": { "type": "boolean" } } }, "ShapeStyle": { "type": "object", "additionalProperties": false, "properties": { "fill": { "type": "string", "enum": ["none", "slate", "green", "blue", "amber", "red", "violet", "orange", "lime", "teal", "cyan", "indigo", "pink"] }, "textColor": { "$ref": "#/$defs/ColorToken" }, "fontSize": { "$ref": "#/$defs/FontSize" }, "fontFamily": { "$ref": "#/$defs/FontFamily" }, "bold": { "type": "boolean" }, "italic": { "type": "boolean" }, "align": { "type": "string", "enum": ["left", "center", "right"] }, "stroke": { "type": "string", "enum": ["solid", "dashed", "dotted"] }, "strokeWidth": { "type": "string", "enum": ["thin", "medium", "thick"] }, "arrowheads": { "type": "string", "enum": ["none", "end", "both"] } } }, "FontSize": { "type": "integer", "minimum": 8, "maximum": 96 }, "FontFamily": { "type": "string", "enum": ["sans", "serif", "mono"] }, "AnnotationText": { "type": "string", "maxLength": 1e3, "pattern": "^[^\\u0000-\\u0008\\u000b\\u000c\\u000e-\\u001f\\u007f]*$" }, "Layout": { "type": "object", "additionalProperties": false, "required": ["nodes", "groups", "viewport"], "properties": { "nodes": { "type": "array", "maxItems": 100, "items": { "$ref": "#/$defs/NodePosition" } }, "services": { "type": "array", "maxItems": 100, "items": { "$ref": "#/$defs/ServicePosition" } }, "stages": { "type": "array", "maxItems": 30, "items": { "$ref": "#/$defs/StagePosition" } }, "groups": { "type": "array", "maxItems": 50, "items": { "$ref": "#/$defs/GroupBounds" } }, "collapsed": { "type": "boolean", "const": true }, "viewport": { "$ref": "#/$defs/Viewport" } } }, "Coordinate": { "type": "integer", "minimum": -1e5, "maximum": 1e5 }, "NodePosition": { "type": "object", "additionalProperties": false, "required": ["nodeId", "x", "y"], "properties": { "nodeId": { "$ref": "#/$defs/Id" }, "x": { "$ref": "#/$defs/Coordinate" }, "y": { "$ref": "#/$defs/Coordinate" }, "width": { "$ref": "#/$defs/ItemWidth" }, "height": { "$ref": "#/$defs/ItemHeight" }, "layer": { "$ref": "#/$defs/Layer" } } }, "ServicePosition": { "type": "object", "additionalProperties": false, "required": ["serviceId", "x", "y"], "properties": { "serviceId": { "$ref": "#/$defs/Id" }, "x": { "$ref": "#/$defs/Coordinate" }, "y": { "$ref": "#/$defs/Coordinate" }, "width": { "$ref": "#/$defs/ItemWidth" }, "height": { "$ref": "#/$defs/ItemHeight" }, "layer": { "$ref": "#/$defs/Layer" } } }, "StagePosition": { "type": "object", "additionalProperties": false, "required": ["stageId", "x", "y"], "properties": { "stageId": { "$ref": "#/$defs/Id" }, "x": { "$ref": "#/$defs/Coordinate" }, "y": { "$ref": "#/$defs/Coordinate" }, "width": { "$ref": "#/$defs/ItemWidth" }, "height": { "$ref": "#/$defs/ItemHeight" }, "layer": { "$ref": "#/$defs/Layer" } } }, "GroupBounds": { "type": "object", "additionalProperties": false, "required": ["groupId", "x", "y", "width", "height"], "properties": { "groupId": { "$ref": "#/$defs/Id" }, "x": { "$ref": "#/$defs/Coordinate" }, "y": { "$ref": "#/$defs/Coordinate" }, "width": { "type": "integer", "minimum": 1, "maximum": 1e5 }, "height": { "type": "integer", "minimum": 1, "maximum": 1e5 }, "collapsed": { "type": "boolean", "const": true } } }, "Viewport": { "type": "object", "additionalProperties": false, "required": ["x", "y", "zoom"], "properties": { "x": { "$ref": "#/$defs/Coordinate" }, "y": { "$ref": "#/$defs/Coordinate" }, "zoom": { "type": "number", "minimum": 0.1, "maximum": 4 } } }, "Simulation": { "type": "object", "additionalProperties": false, "required": ["scenarios"], "properties": { "scenarios": { "type": "array", "maxItems": 20, "items": { "$ref": "#/$defs/Scenario" } }, "activeScenarioId": { "$ref": "#/$defs/Id" } } }, "Scenario": { "type": "object", "additionalProperties": false, "required": ["id", "name", "seed", "durationMs", "traffic", "faults"], "properties": { "id": { "$ref": "#/$defs/Id" }, "name": { "$ref": "#/$defs/DisplayName" }, "seed": { "type": "integer", "minimum": 0, "maximum": 4294967295 }, "durationMs": { "type": "integer", "minimum": 1e3, "maximum": 36e5 }, "traffic": { "type": "array", "maxItems": 16, "items": { "$ref": "#/$defs/TrafficProfile" } }, "faults": { "type": "array", "maxItems": 64, "items": { "$ref": "#/$defs/Fault" } } } }, "TrafficProfile": { "type": "object", "additionalProperties": false, "required": ["id", "sourceNodeId", "pattern"], "properties": { "id": { "$ref": "#/$defs/Id" }, "sourceNodeId": { "$ref": "#/$defs/Id" }, "pattern": { "$ref": "#/$defs/TrafficPattern" } } }, "TrafficPattern": { "type": "object", "discriminator": { "propertyName": "type" }, "oneOf": [{ "$ref": "#/$defs/ConstantTraffic" }, { "$ref": "#/$defs/RampTraffic" }, { "$ref": "#/$defs/StepTraffic" }, { "$ref": "#/$defs/BurstTraffic" }, { "$ref": "#/$defs/PoissonTraffic" }] }, "ConstantTraffic": { "type": "object", "additionalProperties": false, "required": ["type", "rps"], "properties": { "type": { "const": "constant" }, "rps": { "$ref": "#/$defs/Rate" } } }, "RampTraffic": { "type": "object", "additionalProperties": false, "required": ["type", "fromRps", "toRps"], "properties": { "type": { "const": "ramp" }, "fromRps": { "$ref": "#/$defs/Rate" }, "toRps": { "$ref": "#/$defs/Rate" } } }, "StepTraffic": { "type": "object", "additionalProperties": false, "required": ["type", "fromRps", "toRps", "atMs"], "properties": { "type": { "const": "step" }, "fromRps": { "$ref": "#/$defs/Rate" }, "toRps": { "$ref": "#/$defs/Rate" }, "atMs": { "$ref": "#/$defs/DurationMs" } } }, "BurstTraffic": { "type": "object", "additionalProperties": false, "required": ["type", "baseRps", "burstRps", "periodMs", "burstMs"], "properties": { "type": { "const": "burst" }, "baseRps": { "$ref": "#/$defs/Rate" }, "burstRps": { "$ref": "#/$defs/Rate" }, "periodMs": { "type": "integer", "minimum": 1, "maximum": 36e5 }, "burstMs": { "$ref": "#/$defs/DurationMs" } } }, "PoissonTraffic": { "type": "object", "additionalProperties": false, "required": ["type", "meanRps"], "properties": { "type": { "const": "poisson" }, "meanRps": { "$ref": "#/$defs/Rate" } } }, "FaultTarget": { "type": "object", "additionalProperties": false, "properties": { "nodeId": { "$ref": "#/$defs/Id" }, "edgeId": { "$ref": "#/$defs/Id" } }, "minProperties": 1, "maxProperties": 1 }, "Fault": { "type": "object", "discriminator": { "propertyName": "type" }, "oneOf": [{ "$ref": "#/$defs/CrashFault" }, { "$ref": "#/$defs/LatencyFault" }, { "$ref": "#/$defs/ErrorRateFault" }, { "$ref": "#/$defs/PartitionFault" }, { "$ref": "#/$defs/BrokerDelayFault" }, { "$ref": "#/$defs/DatabaseSlowdownFault" }] }, "CrashFault": { "type": "object", "additionalProperties": false, "required": ["type", "id", "nodeId", "startMs", "durationMs"], "properties": { "type": { "const": "crash" }, "id": { "$ref": "#/$defs/Id" }, "nodeId": { "$ref": "#/$defs/Id" }, "startMs": { "$ref": "#/$defs/DurationMs" }, "durationMs": { "$ref": "#/$defs/DurationMs" } } }, "LatencyFault": { "type": "object", "additionalProperties": false, "required": ["type", "id", "target", "startMs", "durationMs", "addedUs"], "properties": { "type": { "const": "latency" }, "id": { "$ref": "#/$defs/Id" }, "target": { "$ref": "#/$defs/FaultTarget" }, "startMs": { "$ref": "#/$defs/DurationMs" }, "durationMs": { "$ref": "#/$defs/DurationMs" }, "addedUs": { "$ref": "#/$defs/DurationUs" } } }, "ErrorRateFault": { "type": "object", "additionalProperties": false, "required": ["type", "id", "target", "startMs", "durationMs", "probability"], "properties": { "type": { "const": "errorRate" }, "id": { "$ref": "#/$defs/Id" }, "target": { "$ref": "#/$defs/FaultTarget" }, "startMs": { "$ref": "#/$defs/DurationMs" }, "durationMs": { "$ref": "#/$defs/DurationMs" }, "probability": { "$ref": "#/$defs/Probability" } } }, "PartitionFault": { "type": "object", "additionalProperties": false, "required": ["type", "id", "edgeId", "startMs", "durationMs"], "properties": { "type": { "const": "partition" }, "id": { "$ref": "#/$defs/Id" }, "edgeId": { "$ref": "#/$defs/Id" }, "startMs": { "$ref": "#/$defs/DurationMs" }, "durationMs": { "$ref": "#/$defs/DurationMs" } } }, "BrokerDelayFault": { "type": "object", "additionalProperties": false, "required": ["type", "id", "nodeId", "startMs", "durationMs", "addedUs"], "properties": { "type": { "const": "brokerDelay" }, "id": { "$ref": "#/$defs/Id" }, "nodeId": { "$ref": "#/$defs/Id" }, "startMs": { "$ref": "#/$defs/DurationMs" }, "durationMs": { "$ref": "#/$defs/DurationMs" }, "addedUs": { "$ref": "#/$defs/DurationUs" } } }, "DatabaseSlowdownFault": { "type": "object", "additionalProperties": false, "required": ["type", "id", "nodeId", "startMs", "durationMs", "factor"], "properties": { "type": { "const": "dbSlowdown" }, "id": { "$ref": "#/$defs/Id" }, "nodeId": { "$ref": "#/$defs/Id" }, "startMs": { "$ref": "#/$defs/DurationMs" }, "durationMs": { "$ref": "#/$defs/DurationMs" }, "factor": { "type": "number", "minimum": 1, "maximum": 100 } } }, "Implementation": { "type": "object", "additionalProperties": false, "required": ["catalogVersion", "global", "overrides", "deployment"], "properties": { "catalogVersion": { "$ref": "#/$defs/VersionString" }, "global": { "$ref": "#/$defs/ImplementationProfile" }, "overrides": { "type": "array", "maxItems": 100, "items": { "$ref": "#/$defs/NodeOverride" } }, "deployment": { "$ref": "#/$defs/DeploymentProfile" } } }, "CatalogKey": { "type": "string", "pattern": "^[a-z][a-z0-9]*([.-][a-z0-9]+)*$", "maxLength": 64 }, "OptionChoice": { "type": "object", "additionalProperties": false, "required": ["category", "option"], "properties": { "category": { "$ref": "#/$defs/CatalogKey" }, "option": { "$ref": "#/$defs/CatalogKey" } } }, "PackagePin": { "type": "object", "additionalProperties": false, "required": ["packageId", "version"], "properties": { "packageId": { "type": "string", "maxLength": 100, "pattern": "^[A-Za-z0-9_][A-Za-z0-9_.-]*$" }, "version": { "$ref": "#/$defs/VersionString" } } }, "IncludeOptions": { "type": "object", "additionalProperties": false, "required": ["tests", "openTelemetry", "ci", "devContainer", "docs", "sampleSeed"], "properties": { "tests": { "type": "boolean" }, "openTelemetry": { "type": "boolean" }, "ci": { "type": "boolean" }, "devContainer": { "type": "boolean" }, "docs": { "type": "boolean" }, "sampleSeed": { "type": "boolean" } } }, "ImplementationProfile": { "type": "object", "additionalProperties": false, "required": ["ecosystem", "options", "packageVersions", "include"], "properties": { "ecosystem": { "const": "dotnet" }, "options": { "type": "array", "maxItems": 64, "items": { "$ref": "#/$defs/OptionChoice" } }, "packageVersions": { "type": "array", "maxItems": 200, "items": { "$ref": "#/$defs/PackagePin" } }, "include": { "$ref": "#/$defs/IncludeOptions" } } }, "NodeOverride": { "type": "object", "additionalProperties": false, "required": ["nodeId", "options", "packageVersions"], "properties": { "nodeId": { "$ref": "#/$defs/Id" }, "options": { "type": "array", "maxItems": 64, "items": { "$ref": "#/$defs/OptionChoice" } }, "packageVersions": { "type": "array", "maxItems": 200, "items": { "$ref": "#/$defs/PackagePin" } } } }, "DeploymentProfile": { "type": "object", "additionalProperties": false, "required": ["target", "environment", "mapping", "iac", "pipeline"], "properties": { "target": { "type": "string", "enum": ["local", "azure", "aws", "gcp"] }, "region": { "type": "string", "maxLength": 64, "pattern": "^[a-z0-9][a-z0-9-]*$" }, "environment": { "type": "string", "enum": ["dev", "prod"] }, "mapping": { "type": "array", "maxItems": 100, "items": { "$ref": "#/$defs/ServiceMapping" } }, "iac": { "const": "opentofu-hcl" }, "pipeline": { "const": "github-actions-oidc" } } }, "ServiceMapping": { "type": "object", "additionalProperties": false, "required": ["nodeId", "mappingId"], "properties": { "nodeId": { "$ref": "#/$defs/Id" }, "mappingId": { "$ref": "#/$defs/CatalogKey" } } }, "Statement": { "type": "string", "minLength": 1, "maxLength": 500, "pattern": "^[^\\u0000-\\u001f\\u007f]+$" }, "Decision": { "type": "object", "additionalProperties": false, "required": ["status"], "properties": { "status": { "type": "string", "enum": ["confirmed", "proposed", "unresolved", "delegated"] }, "source": { "type": "string", "enum": ["user", "inherited", "default", "recommendation"] }, "strength": { "type": "string", "enum": ["required", "recommended", "optional", "preference"] }, "rationale": { "$ref": "#/$defs/Description" } } }, "DesignScope": { "type": "object", "additionalProperties": false, "required": ["level"], "properties": { "level": { "type": "string", "enum": ["system", "application", "component", "connection"] }, "targetId": { "$ref": "#/$defs/Id" } } }, "Design": { "type": "object", "additionalProperties": false, "required": ["system", "components", "applications", "technologies", "patterns", "qualityRequirements", "decisions", "constraints", "assumptions", "delivery"], "properties": { "system": { "$ref": "#/$defs/SystemDesign" }, "components": { "type": "array", "maxItems": 100, "items": { "$ref": "#/$defs/ComponentDesign" } }, "applications": { "type": "array", "maxItems": 50, "items": { "$ref": "#/$defs/ApplicationDesign" } }, "technologies": { "type": "array", "maxItems": 200, "items": { "$ref": "#/$defs/TechnologySelection" } }, "patterns": { "type": "array", "maxItems": 100, "items": { "$ref": "#/$defs/PatternSelection" } }, "qualityRequirements": { "type": "array", "maxItems": 100, "items": { "$ref": "#/$defs/QualityRequirement" } }, "decisions": { "type": "array", "maxItems": 100, "items": { "$ref": "#/$defs/DesignDecision" } }, "constraints": { "type": "array", "maxItems": 50, "items": { "$ref": "#/$defs/DesignNote" } }, "assumptions": { "type": "array", "maxItems": 50, "items": { "$ref": "#/$defs/DesignNote" } }, "delivery": { "$ref": "#/$defs/Delivery" } } }, "SystemDesign": { "type": "object", "additionalProperties": false, "required": ["styleDecision", "summary"], "properties": { "styleDecision": { "$ref": "#/$defs/Decision" }, "summary": { "$ref": "#/$defs/Description" } } }, "ComponentDesign": { "type": "object", "additionalProperties": false, "required": ["nodeId", "responsibilities"], "properties": { "nodeId": { "$ref": "#/$defs/Id" }, "responsibilities": { "type": "array", "maxItems": 10, "items": { "$ref": "#/$defs/Statement" } } } }, "ApplicationOrganization": { "type": "string", "enum": ["layered", "clean", "hexagonal", "vertical-slice", "modular"] }, "ApplicationDesign": { "type": "object", "additionalProperties": false, "required": ["id", "name", "nodeIds", "organizationDecision", "modules", "dependencyRules", "conventions"], "properties": { "id": { "$ref": "#/$defs/Id" }, "name": { "$ref": "#/$defs/DisplayName" }, "nodeIds": { "type": "array", "maxItems": 100, "items": { "$ref": "#/$defs/Id" } }, "organization": { "$ref": "#/$defs/ApplicationOrganization" }, "organizationDecision": { "$ref": "#/$defs/Decision" }, "modules": { "type": "array", "maxItems": 32, "items": { "$ref": "#/$defs/ApplicationModule" } }, "dependencyRules": { "type": "array", "maxItems": 128, "items": { "$ref": "#/$defs/DependencyRule" } }, "conventions": { "type": "array", "maxItems": 20, "items": { "$ref": "#/$defs/Statement" } } } }, "ApplicationModule": { "type": "object", "additionalProperties": false, "required": ["id", "name", "responsibility"], "properties": { "id": { "$ref": "#/$defs/Id" }, "name": { "$ref": "#/$defs/DisplayName" }, "responsibility": { "$ref": "#/$defs/Description" } } }, "DependencyRule": { "type": "object", "additionalProperties": false, "required": ["id", "fromModuleId", "toModuleId", "rule"], "properties": { "id": { "$ref": "#/$defs/Id" }, "fromModuleId": { "$ref": "#/$defs/Id" }, "toModuleId": { "$ref": "#/$defs/Id" }, "rule": { "type": "string", "enum": ["allowed", "forbidden"] } } }, "CapabilityGroup": { "type": "string", "enum": ["language-framework", "api-communication", "async-messaging", "database", "cache", "storage", "search", "hosting", "data-access", "validation", "authentication", "resilience", "observability", "testing", "api-documentation", "ai-model"] }, "TechnologySelection": { "type": "object", "additionalProperties": false, "required": ["id", "capability", "scope", "decision"], "properties": { "id": { "$ref": "#/$defs/Id" }, "capability": { "$ref": "#/$defs/CapabilityGroup" }, "scope": { "$ref": "#/$defs/DesignScope" }, "choice": { "type": "string", "minLength": 1, "maxLength": 100, "pattern": "^[^\\u0000-\\u001f\\u007f]+$" }, "decision": { "$ref": "#/$defs/Decision" } } }, "EngineeringPattern": { "type": "string", "enum": ["retry", "timeout", "circuit-breaker", "bulkhead", "rate-limiting", "cache-aside", "transactional-outbox", "idempotent-consumer", "dead-letter-queue", "saga", "cqrs", "event-sourcing", "guardrails", "human-approval", "least-privilege-tools", "model-fallback", "token-budget", "evaluation-suite", "retrieval-augmented-generation"] }, "PatternSelection": { "type": "object", "additionalProperties": false, "required": ["id", "pattern", "scope", "purpose", "decision", "verification"], "properties": { "id": { "$ref": "#/$defs/Id" }, "pattern": { "$ref": "#/$defs/EngineeringPattern" }, "scope": { "$ref": "#/$defs/DesignScope" }, "purpose": { "$ref": "#/$defs/Description" }, "decision": { "$ref": "#/$defs/Decision" }, "verification": { "type": "array", "maxItems": 10, "items": { "$ref": "#/$defs/Statement" } } } }, "QualityAttribute": { "type": "string", "enum": ["reliability", "security", "observability", "performance-scaling", "data-integrity", "maintainability-testability", "operations-cost"] }, "QualityTarget": { "type": "object", "additionalProperties": false, "required": ["metric", "comparator", "value", "unit"], "properties": { "metric": { "type": "string", "minLength": 1, "maxLength": 64, "pattern": "^[^\\u0000-\\u001f\\u007f]+$" }, "comparator": { "type": "string", "enum": ["at-most", "at-least", "equals"] }, "value": { "type": "number", "minimum": 0, "maximum": 1e12 }, "unit": { "type": "string", "minLength": 1, "maxLength": 24, "pattern": "^[^\\u0000-\\u001f\\u007f]+$" } } }, "QualityRequirement": { "type": "object", "additionalProperties": false, "required": ["id", "attribute", "scope", "requirement", "mechanisms", "implementation", "verification", "decision"], "properties": { "id": { "$ref": "#/$defs/Id" }, "attribute": { "$ref": "#/$defs/QualityAttribute" }, "scope": { "$ref": "#/$defs/DesignScope" }, "requirement": { "$ref": "#/$defs/Statement" }, "target": { "$ref": "#/$defs/QualityTarget" }, "mechanisms": { "type": "array", "maxItems": 10, "items": { "$ref": "#/$defs/Statement" } }, "implementation": { "type": "array", "maxItems": 10, "items": { "$ref": "#/$defs/Statement" } }, "verification": { "type": "array", "maxItems": 10, "items": { "$ref": "#/$defs/Statement" } }, "decision": { "$ref": "#/$defs/Decision" } } }, "DesignDecision": { "type": "object", "additionalProperties": false, "required": ["id", "title", "statement", "rationale", "status", "relatedIds"], "properties": { "id": { "$ref": "#/$defs/Id" }, "title": { "$ref": "#/$defs/DisplayName" }, "statement": { "$ref": "#/$defs/Description" }, "rationale": { "$ref": "#/$defs/Description" }, "status": { "type": "string", "enum": ["proposed", "accepted", "superseded"] }, "relatedIds": { "type": "array", "maxItems": 20, "items": { "$ref": "#/$defs/Id" } } } }, "DesignNote": { "type": "object", "additionalProperties": false, "required": ["id", "statement"], "properties": { "id": { "$ref": "#/$defs/Id" }, "statement": { "$ref": "#/$defs/Statement" } } }, "Delivery": { "type": "object", "additionalProperties": false, "required": ["targetDecision", "environments", "services", "connections", "pipeline"], "properties": { "target": { "type": "string", "enum": ["azure", "aws", "gcp"] }, "targetDecision": { "$ref": "#/$defs/Decision" }, "environments": { "type": "array", "maxItems": 8, "items": { "$ref": "#/$defs/DeliveryEnvironment" } }, "services": { "type": "array", "maxItems": 100, "items": { "$ref": "#/$defs/CloudService" } }, "connections": { "type": "array", "maxItems": 300, "items": { "$ref": "#/$defs/CloudConnection" } }, "pipeline": { "$ref": "#/$defs/PipelineDesign" } } }, "DeliveryEnvironment": { "type": "object", "additionalProperties": false, "required": ["id", "name", "kind", "approval"], "properties": { "id": { "$ref": "#/$defs/Id" }, "name": { "$ref": "#/$defs/DisplayName" }, "kind": { "type": "string", "enum": ["development", "test", "staging", "production"] }, "approval": { "type": "string", "enum": ["none", "manual"] } } }, "CloudService": { "type": "object", "additionalProperties": false, "required": ["id", "decision", "nodeIds", "environments"], "properties": { "id": { "$ref": "#/$defs/Id" }, "name": { "$ref": "#/$defs/DisplayName" }, "mappingId": { "$ref": "#/$defs/CatalogKey" }, "customService": { "$ref": "#/$defs/DisplayName" }, "decision": { "$ref": "#/$defs/Decision" }, "nodeIds": { "type": "array", "maxItems": 100, "items": { "$ref": "#/$defs/Id" } }, "scaling": { "$ref": "#/$defs/HostingScaling" }, "ingress": { "type": "string", "enum": ["external", "internal", "none"] }, "notes": { "$ref": "#/$defs/Description" }, "groupId": { "$ref": "#/$defs/Id" }, "color": { "$ref": "#/$defs/ColorToken" }, "style": { "$ref": "#/$defs/LabelStyle" }, "environments": { "type": "array", "maxItems": 8, "items": { "$ref": "#/$defs/ServiceEnvironment" } } } }, "ServiceEnvironment": { "type": "object", "additionalProperties": false, "required": ["environmentId", "used"], "properties": { "environmentId": { "$ref": "#/$defs/Id" }, "used": { "type": "boolean" }, "size": { "$ref": "#/$defs/DisplayName" }, "scaling": { "$ref": "#/$defs/HostingScaling" } } }, "CloudConnection": { "type": "object", "additionalProperties": false, "required": ["id", "from", "to"], "properties": { "id": { "$ref": "#/$defs/Id" }, "from": { "$ref": "#/$defs/Id" }, "to": { "$ref": "#/$defs/Id" }, "label": { "$ref": "#/$defs/DisplayName" } } }, "HostingScaling": { "type": "object", "additionalProperties": false, "required": ["minReplicas", "maxReplicas"], "properties": { "minReplicas": { "type": "integer", "minimum": 0, "maximum": 1e3 }, "maxReplicas": { "type": "integer", "minimum": 1, "maximum": 1e3 } } }, "PipelineDesign": { "type": "object", "additionalProperties": false, "required": ["platformDecision", "stages"], "properties": { "platform": { "type": "string", "enum": ["github-actions"] }, "customPlatform": { "$ref": "#/$defs/DisplayName" }, "platformDecision": { "$ref": "#/$defs/Decision" }, "triggers": { "type": "array", "maxItems": 5, "items": { "$ref": "#/$defs/PipelineTrigger" } }, "stages": { "type": "array", "maxItems": 30, "items": { "$ref": "#/$defs/PipelineStage" } } } }, "PipelineTriggerKind": { "type": "string", "enum": ["change-proposed", "branch-updated", "tag-created", "schedule", "manual"] }, "PipelineTrigger": { "type": "object", "additionalProperties": false, "required": ["kind"], "properties": { "kind": { "$ref": "#/$defs/PipelineTriggerKind" }, "branches": { "type": "array", "minItems": 1, "maxItems": 10, "items": { "$ref": "#/$defs/GitRefPattern" } }, "tags": { "type": "array", "minItems": 1, "maxItems": 10, "items": { "$ref": "#/$defs/GitRefPattern" } }, "schedule": { "type": "string", "maxLength": 100, "pattern": "^[0-9*,/-]+( [0-9*,/-]+){4}$" } } }, "GitRefPattern": { "type": "string", "minLength": 1, "maxLength": 100, "pattern": "^[A-Za-z0-9_*][A-Za-z0-9._/*+-]*$" }, "PipelineStage": { "type": "object", "additionalProperties": false, "required": ["id", "name", "kind", "dependsOn", "steps"], "properties": { "id": { "$ref": "#/$defs/Id" }, "name": { "$ref": "#/$defs/DisplayName" }, "kind": { "type": "string", "enum": ["build", "test", "scan", "deploy", "custom"] }, "dependsOn": { "type": "array", "maxItems": 30, "items": { "$ref": "#/$defs/Id" } }, "environmentId": { "$ref": "#/$defs/Id" }, "runsOn": { "type": "array", "minItems": 1, "maxItems": 5, "items": { "$ref": "#/$defs/PipelineTriggerKind" } }, "runWhen": { "type": "string", "enum": ["failure", "always"] }, "groupId": { "$ref": "#/$defs/Id" }, "color": { "$ref": "#/$defs/ColorToken" }, "style": { "$ref": "#/$defs/LabelStyle" }, "steps": { "type": "array", "maxItems": 20, "items": { "$ref": "#/$defs/PipelineStep" } } } }, "PipelineStep": { "type": "object", "additionalProperties": false, "required": ["id", "action"], "properties": { "id": { "$ref": "#/$defs/Id" }, "action": { "$ref": "#/$defs/CatalogKey" }, "tool": { "type": "string", "enum": ["npm", "pnpm", "pip", "uv", "maven", "gradle"] }, "nodeId": { "$ref": "#/$defs/Id" }, "name": { "$ref": "#/$defs/DisplayName" }, "command": { "type": "string", "minLength": 1, "maxLength": 500, "pattern": "^[^\\u0000-\\u001f\\u007f]+$" }, "notes": { "$ref": "#/$defs/Description" } } } } };
var func1 = Object.prototype.hasOwnProperty;
var pattern3 = new RegExp("^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$", "u");
function validate53(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (typeof data === "string") {
      if (!pattern3.test(data)) {
        validate53.errors = [{ instancePath, keyword: "pattern", params: { pattern: "^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$" }, message: 'must match pattern "^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$"' }];
        return false;
      }
    } else {
      validate53.errors = [{ instancePath, keyword: "type", params: { type: "string" }, message: "must be string" }];
      return false;
    }
  }
  validate53.errors = vErrors;
  return errors === 0;
}
var func2 = require_ucs2length().default;
var pattern4 = new RegExp("^[^\\u0000-\\u001f\\u007f]+$", "u");
function validate55(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (typeof data === "string") {
      if (func2(data) > 80) {
        validate55.errors = [{ instancePath, keyword: "maxLength", params: { limit: 80 }, message: "must NOT have more than 80 characters" }];
        return false;
      } else {
        if (func2(data) < 1) {
          validate55.errors = [{ instancePath, keyword: "minLength", params: { limit: 1 }, message: "must NOT have fewer than 1 characters" }];
          return false;
        } else {
          if (!pattern4.test(data)) {
            validate55.errors = [{ instancePath, keyword: "pattern", params: { pattern: "^[^\\u0000-\\u001f\\u007f]+$" }, message: 'must match pattern "^[^\\u0000-\\u001f\\u007f]+$"' }];
            return false;
          }
        }
      }
    } else {
      validate55.errors = [{ instancePath, keyword: "type", params: { type: "string" }, message: "must be string" }];
      return false;
    }
  }
  validate55.errors = vErrors;
  return errors === 0;
}
var pattern5 = new RegExp("^[^\\u0000-\\u0008\\u000b\\u000c\\u000e-\\u001f\\u007f]*$", "u");
function validate57(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (typeof data === "string") {
      if (func2(data) > 2e3) {
        validate57.errors = [{ instancePath, keyword: "maxLength", params: { limit: 2e3 }, message: "must NOT have more than 2000 characters" }];
        return false;
      } else {
        if (!pattern5.test(data)) {
          validate57.errors = [{ instancePath, keyword: "pattern", params: { pattern: "^[^\\u0000-\\u0008\\u000b\\u000c\\u000e-\\u001f\\u007f]*$" }, message: 'must match pattern "^[^\\u0000-\\u0008\\u000b\\u000c\\u000e-\\u001f\\u007f]*$"' }];
          return false;
        }
      }
    } else {
      validate57.errors = [{ instancePath, keyword: "type", params: { type: "string" }, message: "must be string" }];
      return false;
    }
  }
  validate57.errors = vErrors;
  return errors === 0;
}
var schema23 = { "type": "string", "enum": ["event-driven", "microservices", "modular-monolith"] };
function validate59(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (typeof data !== "string") {
    validate59.errors = [{ instancePath, keyword: "type", params: { type: "string" }, message: "must be string" }];
    return false;
  }
  if (!(data === "event-driven" || data === "microservices" || data === "modular-monolith")) {
    validate59.errors = [{ instancePath, keyword: "enum", params: { allowedValues: schema23.enum }, message: "must be equal to one of the allowed values" }];
    return false;
  }
  validate59.errors = vErrors;
  return errors === 0;
}
var pattern6 = new RegExp("^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(\\.\\d{1,3})?Z$", "u");
function validate61(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (typeof data === "string") {
      if (!pattern6.test(data)) {
        validate61.errors = [{ instancePath, keyword: "pattern", params: { pattern: "^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(\\.\\d{1,3})?Z$" }, message: 'must match pattern "^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(\\.\\d{1,3})?Z$"' }];
        return false;
      }
    } else {
      validate61.errors = [{ instancePath, keyword: "type", params: { type: "string" }, message: "must be string" }];
      return false;
    }
  }
  validate61.errors = vErrors;
  return errors === 0;
}
var pattern7 = new RegExp("^\\d+\\.\\d+\\.\\d+(-[0-9A-Za-z.-]+)?(\\+[0-9A-Za-z.-]+)?$", "u");
function validate65(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (typeof data === "string") {
      if (func2(data) > 64) {
        validate65.errors = [{ instancePath, keyword: "maxLength", params: { limit: 64 }, message: "must NOT have more than 64 characters" }];
        return false;
      } else {
        if (!pattern7.test(data)) {
          validate65.errors = [{ instancePath, keyword: "pattern", params: { pattern: "^\\d+\\.\\d+\\.\\d+(-[0-9A-Za-z.-]+)?(\\+[0-9A-Za-z.-]+)?$" }, message: 'must match pattern "^\\d+\\.\\d+\\.\\d+(-[0-9A-Za-z.-]+)?(\\+[0-9A-Za-z.-]+)?$"' }];
          return false;
        }
      }
    } else {
      validate65.errors = [{ instancePath, keyword: "type", params: { type: "string" }, message: "must be string" }];
      return false;
    }
  }
  validate65.errors = vErrors;
  return errors === 0;
}
function validate64(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.app === void 0 && (missing0 = "app") || data.engine === void 0 && (missing0 = "engine")) {
        validate64.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "app" || key0 === "engine")) {
            validate64.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.app !== void 0) {
            const _errs2 = errors;
            if (!validate65(data.app, { instancePath: instancePath + "/app", parentData: data, parentDataProperty: "app", rootData })) {
              vErrors = vErrors === null ? validate65.errors : vErrors.concat(validate65.errors);
              errors = vErrors.length;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.engine !== void 0) {
              const _errs3 = errors;
              if (!validate65(data.engine, { instancePath: instancePath + "/engine", parentData: data, parentDataProperty: "engine", rootData })) {
                vErrors = vErrors === null ? validate65.errors : vErrors.concat(validate65.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
          }
        }
      }
    } else {
      validate64.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate64.errors = vErrors;
  return errors === 0;
}
var schema28 = { "type": "object", "additionalProperties": false, "required": ["kind", "id", "name", "slug", "spec"], "properties": { "kind": { "const": "trafficSource" }, "id": { "$ref": "#/$defs/Id" }, "name": { "$ref": "#/$defs/DisplayName" }, "slug": { "$ref": "#/$defs/Slug" }, "groupId": { "$ref": "#/$defs/Id" }, "color": { "$ref": "#/$defs/ColorToken" }, "style": { "$ref": "#/$defs/LabelStyle" }, "spec": { "$ref": "#/$defs/TrafficSourceSpec" }, "sim": { "$ref": "#/$defs/EmptySim" } } };
var pattern8 = new RegExp("^[a-z][a-z0-9]*(-[a-z0-9]+)*$", "u");
function validate73(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (typeof data === "string") {
      if (func2(data) > 40) {
        validate73.errors = [{ instancePath, keyword: "maxLength", params: { limit: 40 }, message: "must NOT have more than 40 characters" }];
        return false;
      } else {
        if (!pattern8.test(data)) {
          validate73.errors = [{ instancePath, keyword: "pattern", params: { pattern: "^[a-z][a-z0-9]*(-[a-z0-9]+)*$" }, message: 'must match pattern "^[a-z][a-z0-9]*(-[a-z0-9]+)*$"' }];
          return false;
        }
      }
    } else {
      validate73.errors = [{ instancePath, keyword: "type", params: { type: "string" }, message: "must be string" }];
      return false;
    }
  }
  validate73.errors = vErrors;
  return errors === 0;
}
var schema30 = { "type": "string", "enum": ["slate", "green", "blue", "amber", "red", "violet", "orange", "lime", "teal", "cyan", "indigo", "pink"] };
function validate76(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (typeof data !== "string") {
    validate76.errors = [{ instancePath, keyword: "type", params: { type: "string" }, message: "must be string" }];
    return false;
  }
  if (!(data === "slate" || data === "green" || data === "blue" || data === "amber" || data === "red" || data === "violet" || data === "orange" || data === "lime" || data === "teal" || data === "cyan" || data === "indigo" || data === "pink")) {
    validate76.errors = [{ instancePath, keyword: "enum", params: { allowedValues: schema30.enum }, message: "must be equal to one of the allowed values" }];
    return false;
  }
  validate76.errors = vErrors;
  return errors === 0;
}
function validate79(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (!(typeof data == "number" && (!(data % 1) && !isNaN(data)) && isFinite(data))) {
    validate79.errors = [{ instancePath, keyword: "type", params: { type: "integer" }, message: "must be integer" }];
    return false;
  }
  if (errors === 0) {
    if (typeof data == "number" && isFinite(data)) {
      if (data > 96 || isNaN(data)) {
        validate79.errors = [{ instancePath, keyword: "maximum", params: { comparison: "<=", limit: 96 }, message: "must be <= 96" }];
        return false;
      } else {
        if (data < 8 || isNaN(data)) {
          validate79.errors = [{ instancePath, keyword: "minimum", params: { comparison: ">=", limit: 8 }, message: "must be >= 8" }];
          return false;
        }
      }
    }
  }
  validate79.errors = vErrors;
  return errors === 0;
}
var schema33 = { "type": "string", "enum": ["sans", "serif", "mono"] };
function validate81(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (typeof data !== "string") {
    validate81.errors = [{ instancePath, keyword: "type", params: { type: "string" }, message: "must be string" }];
    return false;
  }
  if (!(data === "sans" || data === "serif" || data === "mono")) {
    validate81.errors = [{ instancePath, keyword: "enum", params: { allowedValues: schema33.enum }, message: "must be equal to one of the allowed values" }];
    return false;
  }
  validate81.errors = vErrors;
  return errors === 0;
}
function validate78(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      const _errs1 = errors;
      for (const key0 in data) {
        if (!(key0 === "fontSize" || key0 === "fontFamily" || key0 === "bold" || key0 === "italic")) {
          validate78.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
          return false;
          break;
        }
      }
      if (_errs1 === errors) {
        if (data.fontSize !== void 0) {
          const _errs2 = errors;
          if (!validate79(data.fontSize, { instancePath: instancePath + "/fontSize", parentData: data, parentDataProperty: "fontSize", rootData })) {
            vErrors = vErrors === null ? validate79.errors : vErrors.concat(validate79.errors);
            errors = vErrors.length;
          }
          var valid0 = _errs2 === errors;
        } else {
          var valid0 = true;
        }
        if (valid0) {
          if (data.fontFamily !== void 0) {
            const _errs3 = errors;
            if (!validate81(data.fontFamily, { instancePath: instancePath + "/fontFamily", parentData: data, parentDataProperty: "fontFamily", rootData })) {
              vErrors = vErrors === null ? validate81.errors : vErrors.concat(validate81.errors);
              errors = vErrors.length;
            }
            var valid0 = _errs3 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.bold !== void 0) {
              const _errs4 = errors;
              if (typeof data.bold !== "boolean") {
                validate78.errors = [{ instancePath: instancePath + "/bold", keyword: "type", params: { type: "boolean" }, message: "must be boolean" }];
                return false;
              }
              var valid0 = _errs4 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.italic !== void 0) {
                const _errs6 = errors;
                if (typeof data.italic !== "boolean") {
                  validate78.errors = [{ instancePath: instancePath + "/italic", keyword: "type", params: { type: "boolean" }, message: "must be boolean" }];
                  return false;
                }
                var valid0 = _errs6 === errors;
              } else {
                var valid0 = true;
              }
            }
          }
        }
      }
    } else {
      validate78.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate78.errors = vErrors;
  return errors === 0;
}
function validate84(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      const _errs1 = errors;
      for (const key0 in data) {
        if (!(key0 === "operationId")) {
          validate84.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
          return false;
          break;
        }
      }
      if (_errs1 === errors) {
        if (data.operationId !== void 0) {
          if (!validate53(data.operationId, { instancePath: instancePath + "/operationId", parentData: data, parentDataProperty: "operationId", rootData })) {
            vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
            errors = vErrors.length;
          }
        }
      }
    } else {
      validate84.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate84.errors = vErrors;
  return errors === 0;
}
function validate87(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      for (const key0 in data) {
        validate87.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
        return false;
        break;
      }
    } else {
      validate87.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate87.errors = vErrors;
  return errors === 0;
}
function validate70(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.kind === void 0 && (missing0 = "kind") || data.id === void 0 && (missing0 = "id") || data.name === void 0 && (missing0 = "name") || data.slug === void 0 && (missing0 = "slug") || data.spec === void 0 && (missing0 = "spec")) {
        validate70.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!func1.call(schema28.properties, key0)) {
            validate70.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.kind !== void 0) {
            const _errs2 = errors;
            if ("trafficSource" !== data.kind) {
              validate70.errors = [{ instancePath: instancePath + "/kind", keyword: "const", params: { allowedValue: "trafficSource" }, message: "must be equal to constant" }];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.id !== void 0) {
              const _errs3 = errors;
              if (!validate53(data.id, { instancePath: instancePath + "/id", parentData: data, parentDataProperty: "id", rootData })) {
                vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.name !== void 0) {
                const _errs4 = errors;
                if (!validate55(data.name, { instancePath: instancePath + "/name", parentData: data, parentDataProperty: "name", rootData })) {
                  vErrors = vErrors === null ? validate55.errors : vErrors.concat(validate55.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.slug !== void 0) {
                  const _errs5 = errors;
                  if (!validate73(data.slug, { instancePath: instancePath + "/slug", parentData: data, parentDataProperty: "slug", rootData })) {
                    vErrors = vErrors === null ? validate73.errors : vErrors.concat(validate73.errors);
                    errors = vErrors.length;
                  }
                  var valid0 = _errs5 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.groupId !== void 0) {
                    const _errs6 = errors;
                    if (!validate53(data.groupId, { instancePath: instancePath + "/groupId", parentData: data, parentDataProperty: "groupId", rootData })) {
                      vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                      errors = vErrors.length;
                    }
                    var valid0 = _errs6 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.color !== void 0) {
                      const _errs7 = errors;
                      if (!validate76(data.color, { instancePath: instancePath + "/color", parentData: data, parentDataProperty: "color", rootData })) {
                        vErrors = vErrors === null ? validate76.errors : vErrors.concat(validate76.errors);
                        errors = vErrors.length;
                      }
                      var valid0 = _errs7 === errors;
                    } else {
                      var valid0 = true;
                    }
                    if (valid0) {
                      if (data.style !== void 0) {
                        const _errs8 = errors;
                        if (!validate78(data.style, { instancePath: instancePath + "/style", parentData: data, parentDataProperty: "style", rootData })) {
                          vErrors = vErrors === null ? validate78.errors : vErrors.concat(validate78.errors);
                          errors = vErrors.length;
                        }
                        var valid0 = _errs8 === errors;
                      } else {
                        var valid0 = true;
                      }
                      if (valid0) {
                        if (data.spec !== void 0) {
                          const _errs9 = errors;
                          if (!validate84(data.spec, { instancePath: instancePath + "/spec", parentData: data, parentDataProperty: "spec", rootData })) {
                            vErrors = vErrors === null ? validate84.errors : vErrors.concat(validate84.errors);
                            errors = vErrors.length;
                          }
                          var valid0 = _errs9 === errors;
                        } else {
                          var valid0 = true;
                        }
                        if (valid0) {
                          if (data.sim !== void 0) {
                            const _errs10 = errors;
                            if (!validate87(data.sim, { instancePath: instancePath + "/sim", parentData: data, parentDataProperty: "sim", rootData })) {
                              vErrors = vErrors === null ? validate87.errors : vErrors.concat(validate87.errors);
                              errors = vErrors.length;
                            }
                            var valid0 = _errs10 === errors;
                          } else {
                            var valid0 = true;
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate70.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate70.errors = vErrors;
  return errors === 0;
}
var schema36 = { "type": "object", "additionalProperties": false, "required": ["kind", "id", "name", "slug", "spec"], "properties": { "kind": { "const": "gateway" }, "id": { "$ref": "#/$defs/Id" }, "name": { "$ref": "#/$defs/DisplayName" }, "slug": { "$ref": "#/$defs/Slug" }, "groupId": { "$ref": "#/$defs/Id" }, "color": { "$ref": "#/$defs/ColorToken" }, "style": { "$ref": "#/$defs/LabelStyle" }, "spec": { "$ref": "#/$defs/GatewaySpec" }, "sim": { "$ref": "#/$defs/LatencySim" } } };
function validate97(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.permitsPerSecond === void 0 && (missing0 = "permitsPerSecond") || data.burst === void 0 && (missing0 = "burst")) {
        validate97.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "permitsPerSecond" || key0 === "burst")) {
            validate97.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.permitsPerSecond !== void 0) {
            let data0 = data.permitsPerSecond;
            const _errs2 = errors;
            if (!(typeof data0 == "number" && (!(data0 % 1) && !isNaN(data0)) && isFinite(data0))) {
              validate97.errors = [{ instancePath: instancePath + "/permitsPerSecond", keyword: "type", params: { type: "integer" }, message: "must be integer" }];
              return false;
            }
            if (errors === _errs2) {
              if (typeof data0 == "number" && isFinite(data0)) {
                if (data0 > 1e5 || isNaN(data0)) {
                  validate97.errors = [{ instancePath: instancePath + "/permitsPerSecond", keyword: "maximum", params: { comparison: "<=", limit: 1e5 }, message: "must be <= 100000" }];
                  return false;
                } else {
                  if (data0 < 1 || isNaN(data0)) {
                    validate97.errors = [{ instancePath: instancePath + "/permitsPerSecond", keyword: "minimum", params: { comparison: ">=", limit: 1 }, message: "must be >= 1" }];
                    return false;
                  }
                }
              }
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.burst !== void 0) {
              let data1 = data.burst;
              const _errs4 = errors;
              if (!(typeof data1 == "number" && (!(data1 % 1) && !isNaN(data1)) && isFinite(data1))) {
                validate97.errors = [{ instancePath: instancePath + "/burst", keyword: "type", params: { type: "integer" }, message: "must be integer" }];
                return false;
              }
              if (errors === _errs4) {
                if (typeof data1 == "number" && isFinite(data1)) {
                  if (data1 > 1e5 || isNaN(data1)) {
                    validate97.errors = [{ instancePath: instancePath + "/burst", keyword: "maximum", params: { comparison: "<=", limit: 1e5 }, message: "must be <= 100000" }];
                    return false;
                  } else {
                    if (data1 < 0 || isNaN(data1)) {
                      validate97.errors = [{ instancePath: instancePath + "/burst", keyword: "minimum", params: { comparison: ">=", limit: 0 }, message: "must be >= 0" }];
                      return false;
                    }
                  }
                }
              }
              var valid0 = _errs4 === errors;
            } else {
              var valid0 = true;
            }
          }
        }
      }
    } else {
      validate97.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate97.errors = vErrors;
  return errors === 0;
}
function validate96(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      const _errs1 = errors;
      for (const key0 in data) {
        if (!(key0 === "rateLimit")) {
          validate96.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
          return false;
          break;
        }
      }
      if (_errs1 === errors) {
        if (data.rateLimit !== void 0) {
          if (!validate97(data.rateLimit, { instancePath: instancePath + "/rateLimit", parentData: data, parentDataProperty: "rateLimit", rootData })) {
            vErrors = vErrors === null ? validate97.errors : vErrors.concat(validate97.errors);
            errors = vErrors.length;
          }
        }
      }
    } else {
      validate96.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate96.errors = vErrors;
  return errors === 0;
}
function validate103(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (!(typeof data == "number" && (!(data % 1) && !isNaN(data)) && isFinite(data))) {
    validate103.errors = [{ instancePath, keyword: "type", params: { type: "integer" }, message: "must be integer" }];
    return false;
  }
  if (errors === 0) {
    if (typeof data == "number" && isFinite(data)) {
      if (data > 36e8 || isNaN(data)) {
        validate103.errors = [{ instancePath, keyword: "maximum", params: { comparison: "<=", limit: 36e8 }, message: "must be <= 3600000000" }];
        return false;
      } else {
        if (data < 0 || isNaN(data)) {
          validate103.errors = [{ instancePath, keyword: "minimum", params: { comparison: ">=", limit: 0 }, message: "must be >= 0" }];
          return false;
        }
      }
    }
  }
  validate103.errors = vErrors;
  return errors === 0;
}
function validate102(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.type === void 0 && (missing0 = "type") || data.valueUs === void 0 && (missing0 = "valueUs")) {
        validate102.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "type" || key0 === "valueUs")) {
            validate102.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.type !== void 0) {
            const _errs2 = errors;
            if ("fixed" !== data.type) {
              validate102.errors = [{ instancePath: instancePath + "/type", keyword: "const", params: { allowedValue: "fixed" }, message: "must be equal to constant" }];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.valueUs !== void 0) {
              const _errs3 = errors;
              if (!validate103(data.valueUs, { instancePath: instancePath + "/valueUs", parentData: data, parentDataProperty: "valueUs", rootData })) {
                vErrors = vErrors === null ? validate103.errors : vErrors.concat(validate103.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
          }
        }
      }
    } else {
      validate102.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate102.errors = vErrors;
  return errors === 0;
}
function validate105(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.type === void 0 && (missing0 = "type") || data.minUs === void 0 && (missing0 = "minUs") || data.maxUs === void 0 && (missing0 = "maxUs")) {
        validate105.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "type" || key0 === "minUs" || key0 === "maxUs")) {
            validate105.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.type !== void 0) {
            const _errs2 = errors;
            if ("uniform" !== data.type) {
              validate105.errors = [{ instancePath: instancePath + "/type", keyword: "const", params: { allowedValue: "uniform" }, message: "must be equal to constant" }];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.minUs !== void 0) {
              const _errs3 = errors;
              if (!validate103(data.minUs, { instancePath: instancePath + "/minUs", parentData: data, parentDataProperty: "minUs", rootData })) {
                vErrors = vErrors === null ? validate103.errors : vErrors.concat(validate103.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.maxUs !== void 0) {
                const _errs4 = errors;
                if (!validate103(data.maxUs, { instancePath: instancePath + "/maxUs", parentData: data, parentDataProperty: "maxUs", rootData })) {
                  vErrors = vErrors === null ? validate103.errors : vErrors.concat(validate103.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
            }
          }
        }
      }
    } else {
      validate105.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate105.errors = vErrors;
  return errors === 0;
}
function validate108(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.type === void 0 && (missing0 = "type") || data.p50Us === void 0 && (missing0 = "p50Us") || data.p99Us === void 0 && (missing0 = "p99Us")) {
        validate108.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "type" || key0 === "p50Us" || key0 === "p99Us")) {
            validate108.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.type !== void 0) {
            const _errs2 = errors;
            if ("lognormal" !== data.type) {
              validate108.errors = [{ instancePath: instancePath + "/type", keyword: "const", params: { allowedValue: "lognormal" }, message: "must be equal to constant" }];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.p50Us !== void 0) {
              const _errs3 = errors;
              if (!validate103(data.p50Us, { instancePath: instancePath + "/p50Us", parentData: data, parentDataProperty: "p50Us", rootData })) {
                vErrors = vErrors === null ? validate103.errors : vErrors.concat(validate103.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.p99Us !== void 0) {
                const _errs4 = errors;
                if (!validate103(data.p99Us, { instancePath: instancePath + "/p99Us", parentData: data, parentDataProperty: "p99Us", rootData })) {
                  vErrors = vErrors === null ? validate103.errors : vErrors.concat(validate103.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
            }
          }
        }
      }
    } else {
      validate108.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate108.errors = vErrors;
  return errors === 0;
}
function validate101(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      const tag0 = data.type;
      if (typeof tag0 == "string") {
        if (tag0 === "fixed") {
          if (!validate102(data, { instancePath, parentData, parentDataProperty, rootData })) {
            vErrors = vErrors === null ? validate102.errors : vErrors.concat(validate102.errors);
            errors = vErrors.length;
          }
        } else if (tag0 === "uniform") {
          if (!validate105(data, { instancePath, parentData, parentDataProperty, rootData })) {
            vErrors = vErrors === null ? validate105.errors : vErrors.concat(validate105.errors);
            errors = vErrors.length;
          }
        } else if (tag0 === "lognormal") {
          if (!validate108(data, { instancePath, parentData, parentDataProperty, rootData })) {
            vErrors = vErrors === null ? validate108.errors : vErrors.concat(validate108.errors);
            errors = vErrors.length;
          }
        } else {
          validate101.errors = [{ instancePath, keyword: "discriminator", params: { error: "mapping", tag: "type", tagValue: tag0 }, message: 'value of tag "type" must be in oneOf' }];
          return false;
        }
      } else {
        validate101.errors = [{ instancePath, keyword: "discriminator", params: { error: "tag", tag: "type", tagValue: tag0 }, message: 'tag "type" must be string' }];
        return false;
      }
    } else {
      validate101.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate101.errors = vErrors;
  return errors === 0;
}
function validate100(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.latency === void 0 && (missing0 = "latency")) {
        validate100.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "latency")) {
            validate100.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.latency !== void 0) {
            if (!validate101(data.latency, { instancePath: instancePath + "/latency", parentData: data, parentDataProperty: "latency", rootData })) {
              vErrors = vErrors === null ? validate101.errors : vErrors.concat(validate101.errors);
              errors = vErrors.length;
            }
          }
        }
      }
    } else {
      validate100.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate100.errors = vErrors;
  return errors === 0;
}
function validate89(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.kind === void 0 && (missing0 = "kind") || data.id === void 0 && (missing0 = "id") || data.name === void 0 && (missing0 = "name") || data.slug === void 0 && (missing0 = "slug") || data.spec === void 0 && (missing0 = "spec")) {
        validate89.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!func1.call(schema36.properties, key0)) {
            validate89.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.kind !== void 0) {
            const _errs2 = errors;
            if ("gateway" !== data.kind) {
              validate89.errors = [{ instancePath: instancePath + "/kind", keyword: "const", params: { allowedValue: "gateway" }, message: "must be equal to constant" }];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.id !== void 0) {
              const _errs3 = errors;
              if (!validate53(data.id, { instancePath: instancePath + "/id", parentData: data, parentDataProperty: "id", rootData })) {
                vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.name !== void 0) {
                const _errs4 = errors;
                if (!validate55(data.name, { instancePath: instancePath + "/name", parentData: data, parentDataProperty: "name", rootData })) {
                  vErrors = vErrors === null ? validate55.errors : vErrors.concat(validate55.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.slug !== void 0) {
                  const _errs5 = errors;
                  if (!validate73(data.slug, { instancePath: instancePath + "/slug", parentData: data, parentDataProperty: "slug", rootData })) {
                    vErrors = vErrors === null ? validate73.errors : vErrors.concat(validate73.errors);
                    errors = vErrors.length;
                  }
                  var valid0 = _errs5 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.groupId !== void 0) {
                    const _errs6 = errors;
                    if (!validate53(data.groupId, { instancePath: instancePath + "/groupId", parentData: data, parentDataProperty: "groupId", rootData })) {
                      vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                      errors = vErrors.length;
                    }
                    var valid0 = _errs6 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.color !== void 0) {
                      const _errs7 = errors;
                      if (!validate76(data.color, { instancePath: instancePath + "/color", parentData: data, parentDataProperty: "color", rootData })) {
                        vErrors = vErrors === null ? validate76.errors : vErrors.concat(validate76.errors);
                        errors = vErrors.length;
                      }
                      var valid0 = _errs7 === errors;
                    } else {
                      var valid0 = true;
                    }
                    if (valid0) {
                      if (data.style !== void 0) {
                        const _errs8 = errors;
                        if (!validate78(data.style, { instancePath: instancePath + "/style", parentData: data, parentDataProperty: "style", rootData })) {
                          vErrors = vErrors === null ? validate78.errors : vErrors.concat(validate78.errors);
                          errors = vErrors.length;
                        }
                        var valid0 = _errs8 === errors;
                      } else {
                        var valid0 = true;
                      }
                      if (valid0) {
                        if (data.spec !== void 0) {
                          const _errs9 = errors;
                          if (!validate96(data.spec, { instancePath: instancePath + "/spec", parentData: data, parentDataProperty: "spec", rootData })) {
                            vErrors = vErrors === null ? validate96.errors : vErrors.concat(validate96.errors);
                            errors = vErrors.length;
                          }
                          var valid0 = _errs9 === errors;
                        } else {
                          var valid0 = true;
                        }
                        if (valid0) {
                          if (data.sim !== void 0) {
                            const _errs10 = errors;
                            if (!validate100(data.sim, { instancePath: instancePath + "/sim", parentData: data, parentDataProperty: "sim", rootData })) {
                              vErrors = vErrors === null ? validate100.errors : vErrors.concat(validate100.errors);
                              errors = vErrors.length;
                            }
                            var valid0 = _errs10 === errors;
                          } else {
                            var valid0 = true;
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate89.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate89.errors = vErrors;
  return errors === 0;
}
var schema45 = { "type": "object", "additionalProperties": false, "required": ["kind", "id", "name", "slug", "spec"], "properties": { "kind": { "const": "service" }, "id": { "$ref": "#/$defs/Id" }, "name": { "$ref": "#/$defs/DisplayName" }, "slug": { "$ref": "#/$defs/Slug" }, "groupId": { "$ref": "#/$defs/Id" }, "color": { "$ref": "#/$defs/ColorToken" }, "style": { "$ref": "#/$defs/LabelStyle" }, "spec": { "$ref": "#/$defs/ServiceSpec" }, "sim": { "$ref": "#/$defs/ProcessingSim" } } };
var pattern9 = new RegExp("^[A-Za-z][A-Za-z0-9]{0,63}$", "u");
function validate126(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (typeof data === "string") {
      if (!pattern9.test(data)) {
        validate126.errors = [{ instancePath, keyword: "pattern", params: { pattern: "^[A-Za-z][A-Za-z0-9]{0,63}$" }, message: 'must match pattern "^[A-Za-z][A-Za-z0-9]{0,63}$"' }];
        return false;
      }
    } else {
      validate126.errors = [{ instancePath, keyword: "type", params: { type: "string" }, message: "must be string" }];
      return false;
    }
  }
  validate126.errors = vErrors;
  return errors === 0;
}
var schema50 = { "type": "object", "additionalProperties": false, "required": ["type", "method", "path"], "properties": { "type": { "const": "http" }, "method": { "type": "string", "enum": ["GET", "POST", "PUT", "PATCH", "DELETE"] }, "path": { "type": "string", "maxLength": 200, "pattern": "^/[A-Za-z0-9/_{}.-]*$" }, "requestContractId": { "$ref": "#/$defs/Id" }, "responseContractId": { "$ref": "#/$defs/Id" } } };
var pattern10 = new RegExp("^/[A-Za-z0-9/_{}.-]*$", "u");
function validate129(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.type === void 0 && (missing0 = "type") || data.method === void 0 && (missing0 = "method") || data.path === void 0 && (missing0 = "path")) {
        validate129.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "type" || key0 === "method" || key0 === "path" || key0 === "requestContractId" || key0 === "responseContractId")) {
            validate129.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.type !== void 0) {
            const _errs2 = errors;
            if ("http" !== data.type) {
              validate129.errors = [{ instancePath: instancePath + "/type", keyword: "const", params: { allowedValue: "http" }, message: "must be equal to constant" }];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.method !== void 0) {
              let data1 = data.method;
              const _errs3 = errors;
              if (typeof data1 !== "string") {
                validate129.errors = [{ instancePath: instancePath + "/method", keyword: "type", params: { type: "string" }, message: "must be string" }];
                return false;
              }
              if (!(data1 === "GET" || data1 === "POST" || data1 === "PUT" || data1 === "PATCH" || data1 === "DELETE")) {
                validate129.errors = [{ instancePath: instancePath + "/method", keyword: "enum", params: { allowedValues: schema50.properties.method.enum }, message: "must be equal to one of the allowed values" }];
                return false;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.path !== void 0) {
                let data2 = data.path;
                const _errs5 = errors;
                if (errors === _errs5) {
                  if (typeof data2 === "string") {
                    if (func2(data2) > 200) {
                      validate129.errors = [{ instancePath: instancePath + "/path", keyword: "maxLength", params: { limit: 200 }, message: "must NOT have more than 200 characters" }];
                      return false;
                    } else {
                      if (!pattern10.test(data2)) {
                        validate129.errors = [{ instancePath: instancePath + "/path", keyword: "pattern", params: { pattern: "^/[A-Za-z0-9/_{}.-]*$" }, message: 'must match pattern "^/[A-Za-z0-9/_{}.-]*$"' }];
                        return false;
                      }
                    }
                  } else {
                    validate129.errors = [{ instancePath: instancePath + "/path", keyword: "type", params: { type: "string" }, message: "must be string" }];
                    return false;
                  }
                }
                var valid0 = _errs5 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.requestContractId !== void 0) {
                  const _errs7 = errors;
                  if (!validate53(data.requestContractId, { instancePath: instancePath + "/requestContractId", parentData: data, parentDataProperty: "requestContractId", rootData })) {
                    vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                    errors = vErrors.length;
                  }
                  var valid0 = _errs7 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.responseContractId !== void 0) {
                    const _errs8 = errors;
                    if (!validate53(data.responseContractId, { instancePath: instancePath + "/responseContractId", parentData: data, parentDataProperty: "responseContractId", rootData })) {
                      vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                      errors = vErrors.length;
                    }
                    var valid0 = _errs8 === errors;
                  } else {
                    var valid0 = true;
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate129.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate129.errors = vErrors;
  return errors === 0;
}
function validate132(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.type === void 0 && (missing0 = "type") || data.edgeId === void 0 && (missing0 = "edgeId") || data.contractId === void 0 && (missing0 = "contractId")) {
        validate132.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "type" || key0 === "edgeId" || key0 === "contractId")) {
            validate132.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.type !== void 0) {
            const _errs2 = errors;
            if ("message" !== data.type) {
              validate132.errors = [{ instancePath: instancePath + "/type", keyword: "const", params: { allowedValue: "message" }, message: "must be equal to constant" }];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.edgeId !== void 0) {
              const _errs3 = errors;
              if (!validate53(data.edgeId, { instancePath: instancePath + "/edgeId", parentData: data, parentDataProperty: "edgeId", rootData })) {
                vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.contractId !== void 0) {
                const _errs4 = errors;
                if (!validate53(data.contractId, { instancePath: instancePath + "/contractId", parentData: data, parentDataProperty: "contractId", rootData })) {
                  vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
            }
          }
        }
      }
    } else {
      validate132.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate132.errors = vErrors;
  return errors === 0;
}
function validate128(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      const tag0 = data.type;
      if (typeof tag0 == "string") {
        if (tag0 === "http") {
          if (!validate129(data, { instancePath, parentData, parentDataProperty, rootData })) {
            vErrors = vErrors === null ? validate129.errors : vErrors.concat(validate129.errors);
            errors = vErrors.length;
          }
        } else if (tag0 === "message") {
          if (!validate132(data, { instancePath, parentData, parentDataProperty, rootData })) {
            vErrors = vErrors === null ? validate132.errors : vErrors.concat(validate132.errors);
            errors = vErrors.length;
          }
        } else {
          validate128.errors = [{ instancePath, keyword: "discriminator", params: { error: "mapping", tag: "type", tagValue: tag0 }, message: 'value of tag "type" must be in oneOf' }];
          return false;
        }
      } else {
        validate128.errors = [{ instancePath, keyword: "discriminator", params: { error: "tag", tag: "type", tagValue: tag0 }, message: 'tag "type" must be string' }];
        return false;
      }
    } else {
      validate128.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate128.errors = vErrors;
  return errors === 0;
}
function validate139(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.type === void 0 && (missing0 = "type") || data.edgeId === void 0 && (missing0 = "edgeId")) {
        validate139.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "type" || key0 === "edgeId" || key0 === "operationId")) {
            validate139.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.type !== void 0) {
            const _errs2 = errors;
            if ("call" !== data.type) {
              validate139.errors = [{ instancePath: instancePath + "/type", keyword: "const", params: { allowedValue: "call" }, message: "must be equal to constant" }];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.edgeId !== void 0) {
              const _errs3 = errors;
              if (!validate53(data.edgeId, { instancePath: instancePath + "/edgeId", parentData: data, parentDataProperty: "edgeId", rootData })) {
                vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.operationId !== void 0) {
                const _errs4 = errors;
                if (!validate53(data.operationId, { instancePath: instancePath + "/operationId", parentData: data, parentDataProperty: "operationId", rootData })) {
                  vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
            }
          }
        }
      }
    } else {
      validate139.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate139.errors = vErrors;
  return errors === 0;
}
var schema54 = { "type": "object", "additionalProperties": false, "required": ["type", "edgeId", "contractId", "delivery"], "properties": { "type": { "const": "publish" }, "edgeId": { "$ref": "#/$defs/Id" }, "contractId": { "$ref": "#/$defs/Id" }, "delivery": { "type": "string", "enum": ["direct", "transactional-outbox"] } } };
function validate142(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.type === void 0 && (missing0 = "type") || data.edgeId === void 0 && (missing0 = "edgeId") || data.contractId === void 0 && (missing0 = "contractId") || data.delivery === void 0 && (missing0 = "delivery")) {
        validate142.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "type" || key0 === "edgeId" || key0 === "contractId" || key0 === "delivery")) {
            validate142.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.type !== void 0) {
            const _errs2 = errors;
            if ("publish" !== data.type) {
              validate142.errors = [{ instancePath: instancePath + "/type", keyword: "const", params: { allowedValue: "publish" }, message: "must be equal to constant" }];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.edgeId !== void 0) {
              const _errs3 = errors;
              if (!validate53(data.edgeId, { instancePath: instancePath + "/edgeId", parentData: data, parentDataProperty: "edgeId", rootData })) {
                vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.contractId !== void 0) {
                const _errs4 = errors;
                if (!validate53(data.contractId, { instancePath: instancePath + "/contractId", parentData: data, parentDataProperty: "contractId", rootData })) {
                  vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.delivery !== void 0) {
                  let data3 = data.delivery;
                  const _errs5 = errors;
                  if (typeof data3 !== "string") {
                    validate142.errors = [{ instancePath: instancePath + "/delivery", keyword: "type", params: { type: "string" }, message: "must be string" }];
                    return false;
                  }
                  if (!(data3 === "direct" || data3 === "transactional-outbox")) {
                    validate142.errors = [{ instancePath: instancePath + "/delivery", keyword: "enum", params: { allowedValues: schema54.properties.delivery.enum }, message: "must be equal to one of the allowed values" }];
                    return false;
                  }
                  var valid0 = _errs5 === errors;
                } else {
                  var valid0 = true;
                }
              }
            }
          }
        }
      }
    } else {
      validate142.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate142.errors = vErrors;
  return errors === 0;
}
var schema55 = { "type": "object", "additionalProperties": false, "required": ["type", "edgeId", "mode"], "properties": { "type": { "const": "query" }, "edgeId": { "$ref": "#/$defs/Id" }, "mode": { "type": "string", "enum": ["read", "write"] } } };
function validate145(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.type === void 0 && (missing0 = "type") || data.edgeId === void 0 && (missing0 = "edgeId") || data.mode === void 0 && (missing0 = "mode")) {
        validate145.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "type" || key0 === "edgeId" || key0 === "mode")) {
            validate145.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.type !== void 0) {
            const _errs2 = errors;
            if ("query" !== data.type) {
              validate145.errors = [{ instancePath: instancePath + "/type", keyword: "const", params: { allowedValue: "query" }, message: "must be equal to constant" }];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.edgeId !== void 0) {
              const _errs3 = errors;
              if (!validate53(data.edgeId, { instancePath: instancePath + "/edgeId", parentData: data, parentDataProperty: "edgeId", rootData })) {
                vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.mode !== void 0) {
                let data2 = data.mode;
                const _errs4 = errors;
                if (typeof data2 !== "string") {
                  validate145.errors = [{ instancePath: instancePath + "/mode", keyword: "type", params: { type: "string" }, message: "must be string" }];
                  return false;
                }
                if (!(data2 === "read" || data2 === "write")) {
                  validate145.errors = [{ instancePath: instancePath + "/mode", keyword: "enum", params: { allowedValues: schema55.properties.mode.enum }, message: "must be equal to one of the allowed values" }];
                  return false;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
            }
          }
        }
      }
    } else {
      validate145.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate145.errors = vErrors;
  return errors === 0;
}
function validate147(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.type === void 0 && (missing0 = "type") || data.edgeId === void 0 && (missing0 = "edgeId")) {
        validate147.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "type" || key0 === "edgeId")) {
            validate147.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.type !== void 0) {
            const _errs2 = errors;
            if ("cacheGet" !== data.type) {
              validate147.errors = [{ instancePath: instancePath + "/type", keyword: "const", params: { allowedValue: "cacheGet" }, message: "must be equal to constant" }];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.edgeId !== void 0) {
              const _errs3 = errors;
              if (!validate53(data.edgeId, { instancePath: instancePath + "/edgeId", parentData: data, parentDataProperty: "edgeId", rootData })) {
                vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
          }
        }
      }
    } else {
      validate147.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate147.errors = vErrors;
  return errors === 0;
}
function validate149(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.type === void 0 && (missing0 = "type") || data.edgeId === void 0 && (missing0 = "edgeId")) {
        validate149.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "type" || key0 === "edgeId")) {
            validate149.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.type !== void 0) {
            const _errs2 = errors;
            if ("cacheSet" !== data.type) {
              validate149.errors = [{ instancePath: instancePath + "/type", keyword: "const", params: { allowedValue: "cacheSet" }, message: "must be equal to constant" }];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.edgeId !== void 0) {
              const _errs3 = errors;
              if (!validate53(data.edgeId, { instancePath: instancePath + "/edgeId", parentData: data, parentDataProperty: "edgeId", rootData })) {
                vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
          }
        }
      }
    } else {
      validate149.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate149.errors = vErrors;
  return errors === 0;
}
function validate138(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      const tag0 = data.type;
      if (typeof tag0 == "string") {
        if (tag0 === "call") {
          if (!validate139(data, { instancePath, parentData, parentDataProperty, rootData })) {
            vErrors = vErrors === null ? validate139.errors : vErrors.concat(validate139.errors);
            errors = vErrors.length;
          }
        } else if (tag0 === "publish") {
          if (!validate142(data, { instancePath, parentData, parentDataProperty, rootData })) {
            vErrors = vErrors === null ? validate142.errors : vErrors.concat(validate142.errors);
            errors = vErrors.length;
          }
        } else if (tag0 === "query") {
          if (!validate145(data, { instancePath, parentData, parentDataProperty, rootData })) {
            vErrors = vErrors === null ? validate145.errors : vErrors.concat(validate145.errors);
            errors = vErrors.length;
          }
        } else if (tag0 === "cacheGet") {
          if (!validate147(data, { instancePath, parentData, parentDataProperty, rootData })) {
            vErrors = vErrors === null ? validate147.errors : vErrors.concat(validate147.errors);
            errors = vErrors.length;
          }
        } else if (tag0 === "cacheSet") {
          if (!validate149(data, { instancePath, parentData, parentDataProperty, rootData })) {
            vErrors = vErrors === null ? validate149.errors : vErrors.concat(validate149.errors);
            errors = vErrors.length;
          }
        } else {
          validate138.errors = [{ instancePath, keyword: "discriminator", params: { error: "mapping", tag: "type", tagValue: tag0 }, message: 'value of tag "type" must be in oneOf' }];
          return false;
        }
      } else {
        validate138.errors = [{ instancePath, keyword: "discriminator", params: { error: "tag", tag: "type", tagValue: tag0 }, message: 'tag "type" must be string' }];
        return false;
      }
    } else {
      validate138.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate138.errors = vErrors;
  return errors === 0;
}
function validate124(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.id === void 0 && (missing0 = "id") || data.name === void 0 && (missing0 = "name") || data.trigger === void 0 && (missing0 = "trigger") || data.steps === void 0 && (missing0 = "steps")) {
        validate124.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "id" || key0 === "name" || key0 === "trigger" || key0 === "steps")) {
            validate124.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.id !== void 0) {
            const _errs2 = errors;
            if (!validate53(data.id, { instancePath: instancePath + "/id", parentData: data, parentDataProperty: "id", rootData })) {
              vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
              errors = vErrors.length;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.name !== void 0) {
              const _errs3 = errors;
              if (!validate126(data.name, { instancePath: instancePath + "/name", parentData: data, parentDataProperty: "name", rootData })) {
                vErrors = vErrors === null ? validate126.errors : vErrors.concat(validate126.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.trigger !== void 0) {
                const _errs4 = errors;
                if (!validate128(data.trigger, { instancePath: instancePath + "/trigger", parentData: data, parentDataProperty: "trigger", rootData })) {
                  vErrors = vErrors === null ? validate128.errors : vErrors.concat(validate128.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.steps !== void 0) {
                  let data3 = data.steps;
                  const _errs5 = errors;
                  if (errors === _errs5) {
                    if (Array.isArray(data3)) {
                      if (data3.length > 32) {
                        validate124.errors = [{ instancePath: instancePath + "/steps", keyword: "maxItems", params: { limit: 32 }, message: "must NOT have more than 32 items" }];
                        return false;
                      } else {
                        var valid1 = true;
                        const len0 = data3.length;
                        for (let i0 = 0; i0 < len0; i0++) {
                          const _errs7 = errors;
                          if (!validate138(data3[i0], { instancePath: instancePath + "/steps/" + i0, parentData: data3, parentDataProperty: i0, rootData })) {
                            vErrors = vErrors === null ? validate138.errors : vErrors.concat(validate138.errors);
                            errors = vErrors.length;
                          }
                          var valid1 = _errs7 === errors;
                          if (!valid1) {
                            break;
                          }
                        }
                      }
                    } else {
                      validate124.errors = [{ instancePath: instancePath + "/steps", keyword: "type", params: { type: "array" }, message: "must be array" }];
                      return false;
                    }
                  }
                  var valid0 = _errs5 === errors;
                } else {
                  var valid0 = true;
                }
              }
            }
          }
        }
      }
    } else {
      validate124.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate124.errors = vErrors;
  return errors === 0;
}
var schema59 = { "type": "object", "additionalProperties": false, "required": ["enabled", "maxAttempts", "backoff", "initialMs", "maxMs", "jitter"], "properties": { "enabled": { "type": "boolean" }, "maxAttempts": { "type": "integer", "minimum": 1, "maximum": 10 }, "backoff": { "type": "string", "enum": ["fixed", "exponential"] }, "initialMs": { "$ref": "#/$defs/DurationMs" }, "maxMs": { "$ref": "#/$defs/DurationMs" }, "jitter": { "type": "boolean" } } };
function validate160(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (!(typeof data == "number" && (!(data % 1) && !isNaN(data)) && isFinite(data))) {
    validate160.errors = [{ instancePath, keyword: "type", params: { type: "integer" }, message: "must be integer" }];
    return false;
  }
  if (errors === 0) {
    if (typeof data == "number" && isFinite(data)) {
      if (data > 36e5 || isNaN(data)) {
        validate160.errors = [{ instancePath, keyword: "maximum", params: { comparison: "<=", limit: 36e5 }, message: "must be <= 3600000" }];
        return false;
      } else {
        if (data < 0 || isNaN(data)) {
          validate160.errors = [{ instancePath, keyword: "minimum", params: { comparison: ">=", limit: 0 }, message: "must be >= 0" }];
          return false;
        }
      }
    }
  }
  validate160.errors = vErrors;
  return errors === 0;
}
function validate159(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.enabled === void 0 && (missing0 = "enabled") || data.maxAttempts === void 0 && (missing0 = "maxAttempts") || data.backoff === void 0 && (missing0 = "backoff") || data.initialMs === void 0 && (missing0 = "initialMs") || data.maxMs === void 0 && (missing0 = "maxMs") || data.jitter === void 0 && (missing0 = "jitter")) {
        validate159.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "enabled" || key0 === "maxAttempts" || key0 === "backoff" || key0 === "initialMs" || key0 === "maxMs" || key0 === "jitter")) {
            validate159.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.enabled !== void 0) {
            const _errs2 = errors;
            if (typeof data.enabled !== "boolean") {
              validate159.errors = [{ instancePath: instancePath + "/enabled", keyword: "type", params: { type: "boolean" }, message: "must be boolean" }];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.maxAttempts !== void 0) {
              let data1 = data.maxAttempts;
              const _errs4 = errors;
              if (!(typeof data1 == "number" && (!(data1 % 1) && !isNaN(data1)) && isFinite(data1))) {
                validate159.errors = [{ instancePath: instancePath + "/maxAttempts", keyword: "type", params: { type: "integer" }, message: "must be integer" }];
                return false;
              }
              if (errors === _errs4) {
                if (typeof data1 == "number" && isFinite(data1)) {
                  if (data1 > 10 || isNaN(data1)) {
                    validate159.errors = [{ instancePath: instancePath + "/maxAttempts", keyword: "maximum", params: { comparison: "<=", limit: 10 }, message: "must be <= 10" }];
                    return false;
                  } else {
                    if (data1 < 1 || isNaN(data1)) {
                      validate159.errors = [{ instancePath: instancePath + "/maxAttempts", keyword: "minimum", params: { comparison: ">=", limit: 1 }, message: "must be >= 1" }];
                      return false;
                    }
                  }
                }
              }
              var valid0 = _errs4 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.backoff !== void 0) {
                let data2 = data.backoff;
                const _errs6 = errors;
                if (typeof data2 !== "string") {
                  validate159.errors = [{ instancePath: instancePath + "/backoff", keyword: "type", params: { type: "string" }, message: "must be string" }];
                  return false;
                }
                if (!(data2 === "fixed" || data2 === "exponential")) {
                  validate159.errors = [{ instancePath: instancePath + "/backoff", keyword: "enum", params: { allowedValues: schema59.properties.backoff.enum }, message: "must be equal to one of the allowed values" }];
                  return false;
                }
                var valid0 = _errs6 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.initialMs !== void 0) {
                  const _errs8 = errors;
                  if (!validate160(data.initialMs, { instancePath: instancePath + "/initialMs", parentData: data, parentDataProperty: "initialMs", rootData })) {
                    vErrors = vErrors === null ? validate160.errors : vErrors.concat(validate160.errors);
                    errors = vErrors.length;
                  }
                  var valid0 = _errs8 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.maxMs !== void 0) {
                    const _errs9 = errors;
                    if (!validate160(data.maxMs, { instancePath: instancePath + "/maxMs", parentData: data, parentDataProperty: "maxMs", rootData })) {
                      vErrors = vErrors === null ? validate160.errors : vErrors.concat(validate160.errors);
                      errors = vErrors.length;
                    }
                    var valid0 = _errs9 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.jitter !== void 0) {
                      const _errs10 = errors;
                      if (typeof data.jitter !== "boolean") {
                        validate159.errors = [{ instancePath: instancePath + "/jitter", keyword: "type", params: { type: "boolean" }, message: "must be boolean" }];
                        return false;
                      }
                      var valid0 = _errs10 === errors;
                    } else {
                      var valid0 = true;
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate159.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate159.errors = vErrors;
  return errors === 0;
}
function validate165(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (typeof data == "number" && isFinite(data)) {
      if (data > 1 || isNaN(data)) {
        validate165.errors = [{ instancePath, keyword: "maximum", params: { comparison: "<=", limit: 1 }, message: "must be <= 1" }];
        return false;
      } else {
        if (data < 0 || isNaN(data)) {
          validate165.errors = [{ instancePath, keyword: "minimum", params: { comparison: ">=", limit: 0 }, message: "must be >= 0" }];
          return false;
        }
      }
    } else {
      validate165.errors = [{ instancePath, keyword: "type", params: { type: "number" }, message: "must be number" }];
      return false;
    }
  }
  validate165.errors = vErrors;
  return errors === 0;
}
function validate164(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.enabled === void 0 && (missing0 = "enabled") || data.failureRatio === void 0 && (missing0 = "failureRatio") || data.minThroughput === void 0 && (missing0 = "minThroughput") || data.windowMs === void 0 && (missing0 = "windowMs") || data.breakMs === void 0 && (missing0 = "breakMs")) {
        validate164.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "enabled" || key0 === "failureRatio" || key0 === "minThroughput" || key0 === "windowMs" || key0 === "breakMs")) {
            validate164.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.enabled !== void 0) {
            const _errs2 = errors;
            if (typeof data.enabled !== "boolean") {
              validate164.errors = [{ instancePath: instancePath + "/enabled", keyword: "type", params: { type: "boolean" }, message: "must be boolean" }];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.failureRatio !== void 0) {
              const _errs4 = errors;
              if (!validate165(data.failureRatio, { instancePath: instancePath + "/failureRatio", parentData: data, parentDataProperty: "failureRatio", rootData })) {
                vErrors = vErrors === null ? validate165.errors : vErrors.concat(validate165.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs4 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.minThroughput !== void 0) {
                let data2 = data.minThroughput;
                const _errs5 = errors;
                if (!(typeof data2 == "number" && (!(data2 % 1) && !isNaN(data2)) && isFinite(data2))) {
                  validate164.errors = [{ instancePath: instancePath + "/minThroughput", keyword: "type", params: { type: "integer" }, message: "must be integer" }];
                  return false;
                }
                if (errors === _errs5) {
                  if (typeof data2 == "number" && isFinite(data2)) {
                    if (data2 > 1e4 || isNaN(data2)) {
                      validate164.errors = [{ instancePath: instancePath + "/minThroughput", keyword: "maximum", params: { comparison: "<=", limit: 1e4 }, message: "must be <= 10000" }];
                      return false;
                    } else {
                      if (data2 < 1 || isNaN(data2)) {
                        validate164.errors = [{ instancePath: instancePath + "/minThroughput", keyword: "minimum", params: { comparison: ">=", limit: 1 }, message: "must be >= 1" }];
                        return false;
                      }
                    }
                  }
                }
                var valid0 = _errs5 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.windowMs !== void 0) {
                  let data3 = data.windowMs;
                  const _errs7 = errors;
                  if (!(typeof data3 == "number" && (!(data3 % 1) && !isNaN(data3)) && isFinite(data3))) {
                    validate164.errors = [{ instancePath: instancePath + "/windowMs", keyword: "type", params: { type: "integer" }, message: "must be integer" }];
                    return false;
                  }
                  if (errors === _errs7) {
                    if (typeof data3 == "number" && isFinite(data3)) {
                      if (data3 > 36e5 || isNaN(data3)) {
                        validate164.errors = [{ instancePath: instancePath + "/windowMs", keyword: "maximum", params: { comparison: "<=", limit: 36e5 }, message: "must be <= 3600000" }];
                        return false;
                      } else {
                        if (data3 < 100 || isNaN(data3)) {
                          validate164.errors = [{ instancePath: instancePath + "/windowMs", keyword: "minimum", params: { comparison: ">=", limit: 100 }, message: "must be >= 100" }];
                          return false;
                        }
                      }
                    }
                  }
                  var valid0 = _errs7 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.breakMs !== void 0) {
                    let data4 = data.breakMs;
                    const _errs9 = errors;
                    if (!(typeof data4 == "number" && (!(data4 % 1) && !isNaN(data4)) && isFinite(data4))) {
                      validate164.errors = [{ instancePath: instancePath + "/breakMs", keyword: "type", params: { type: "integer" }, message: "must be integer" }];
                      return false;
                    }
                    if (errors === _errs9) {
                      if (typeof data4 == "number" && isFinite(data4)) {
                        if (data4 > 36e5 || isNaN(data4)) {
                          validate164.errors = [{ instancePath: instancePath + "/breakMs", keyword: "maximum", params: { comparison: "<=", limit: 36e5 }, message: "must be <= 3600000" }];
                          return false;
                        } else {
                          if (data4 < 100 || isNaN(data4)) {
                            validate164.errors = [{ instancePath: instancePath + "/breakMs", keyword: "minimum", params: { comparison: ">=", limit: 100 }, message: "must be >= 100" }];
                            return false;
                          }
                        }
                      }
                    }
                    var valid0 = _errs9 === errors;
                  } else {
                    var valid0 = true;
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate164.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate164.errors = vErrors;
  return errors === 0;
}
function validate158(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.timeoutMs === void 0 && (missing0 = "timeoutMs") || data.retry === void 0 && (missing0 = "retry") || data.circuitBreaker === void 0 && (missing0 = "circuitBreaker")) {
        validate158.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "timeoutMs" || key0 === "retry" || key0 === "circuitBreaker")) {
            validate158.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.timeoutMs !== void 0) {
            let data0 = data.timeoutMs;
            const _errs2 = errors;
            if (!(typeof data0 == "number" && (!(data0 % 1) && !isNaN(data0)) && isFinite(data0))) {
              validate158.errors = [{ instancePath: instancePath + "/timeoutMs", keyword: "type", params: { type: "integer" }, message: "must be integer" }];
              return false;
            }
            if (errors === _errs2) {
              if (typeof data0 == "number" && isFinite(data0)) {
                if (data0 > 6e5 || isNaN(data0)) {
                  validate158.errors = [{ instancePath: instancePath + "/timeoutMs", keyword: "maximum", params: { comparison: "<=", limit: 6e5 }, message: "must be <= 600000" }];
                  return false;
                } else {
                  if (data0 < 1 || isNaN(data0)) {
                    validate158.errors = [{ instancePath: instancePath + "/timeoutMs", keyword: "minimum", params: { comparison: ">=", limit: 1 }, message: "must be >= 1" }];
                    return false;
                  }
                }
              }
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.retry !== void 0) {
              const _errs4 = errors;
              if (!validate159(data.retry, { instancePath: instancePath + "/retry", parentData: data, parentDataProperty: "retry", rootData })) {
                vErrors = vErrors === null ? validate159.errors : vErrors.concat(validate159.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs4 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.circuitBreaker !== void 0) {
                const _errs5 = errors;
                if (!validate164(data.circuitBreaker, { instancePath: instancePath + "/circuitBreaker", parentData: data, parentDataProperty: "circuitBreaker", rootData })) {
                  vErrors = vErrors === null ? validate164.errors : vErrors.concat(validate164.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs5 === errors;
              } else {
                var valid0 = true;
              }
            }
          }
        }
      }
    } else {
      validate158.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate158.errors = vErrors;
  return errors === 0;
}
function validate123(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.operations === void 0 && (missing0 = "operations")) {
        validate123.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "replicas" || key0 === "concurrency" || key0 === "queueCapacity" || key0 === "operations" || key0 === "resilience")) {
            validate123.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.replicas !== void 0) {
            let data0 = data.replicas;
            const _errs2 = errors;
            if (!(typeof data0 == "number" && (!(data0 % 1) && !isNaN(data0)) && isFinite(data0))) {
              validate123.errors = [{ instancePath: instancePath + "/replicas", keyword: "type", params: { type: "integer" }, message: "must be integer" }];
              return false;
            }
            if (errors === _errs2) {
              if (typeof data0 == "number" && isFinite(data0)) {
                if (data0 > 50 || isNaN(data0)) {
                  validate123.errors = [{ instancePath: instancePath + "/replicas", keyword: "maximum", params: { comparison: "<=", limit: 50 }, message: "must be <= 50" }];
                  return false;
                } else {
                  if (data0 < 1 || isNaN(data0)) {
                    validate123.errors = [{ instancePath: instancePath + "/replicas", keyword: "minimum", params: { comparison: ">=", limit: 1 }, message: "must be >= 1" }];
                    return false;
                  }
                }
              }
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.concurrency !== void 0) {
              let data1 = data.concurrency;
              const _errs4 = errors;
              if (!(typeof data1 == "number" && (!(data1 % 1) && !isNaN(data1)) && isFinite(data1))) {
                validate123.errors = [{ instancePath: instancePath + "/concurrency", keyword: "type", params: { type: "integer" }, message: "must be integer" }];
                return false;
              }
              if (errors === _errs4) {
                if (typeof data1 == "number" && isFinite(data1)) {
                  if (data1 > 1024 || isNaN(data1)) {
                    validate123.errors = [{ instancePath: instancePath + "/concurrency", keyword: "maximum", params: { comparison: "<=", limit: 1024 }, message: "must be <= 1024" }];
                    return false;
                  } else {
                    if (data1 < 1 || isNaN(data1)) {
                      validate123.errors = [{ instancePath: instancePath + "/concurrency", keyword: "minimum", params: { comparison: ">=", limit: 1 }, message: "must be >= 1" }];
                      return false;
                    }
                  }
                }
              }
              var valid0 = _errs4 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.queueCapacity !== void 0) {
                let data2 = data.queueCapacity;
                const _errs6 = errors;
                if (!(typeof data2 == "number" && (!(data2 % 1) && !isNaN(data2)) && isFinite(data2))) {
                  validate123.errors = [{ instancePath: instancePath + "/queueCapacity", keyword: "type", params: { type: "integer" }, message: "must be integer" }];
                  return false;
                }
                if (errors === _errs6) {
                  if (typeof data2 == "number" && isFinite(data2)) {
                    if (data2 > 1e5 || isNaN(data2)) {
                      validate123.errors = [{ instancePath: instancePath + "/queueCapacity", keyword: "maximum", params: { comparison: "<=", limit: 1e5 }, message: "must be <= 100000" }];
                      return false;
                    } else {
                      if (data2 < 0 || isNaN(data2)) {
                        validate123.errors = [{ instancePath: instancePath + "/queueCapacity", keyword: "minimum", params: { comparison: ">=", limit: 0 }, message: "must be >= 0" }];
                        return false;
                      }
                    }
                  }
                }
                var valid0 = _errs6 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.operations !== void 0) {
                  let data3 = data.operations;
                  const _errs8 = errors;
                  if (errors === _errs8) {
                    if (Array.isArray(data3)) {
                      if (data3.length > 32) {
                        validate123.errors = [{ instancePath: instancePath + "/operations", keyword: "maxItems", params: { limit: 32 }, message: "must NOT have more than 32 items" }];
                        return false;
                      } else {
                        var valid1 = true;
                        const len0 = data3.length;
                        for (let i0 = 0; i0 < len0; i0++) {
                          const _errs10 = errors;
                          if (!validate124(data3[i0], { instancePath: instancePath + "/operations/" + i0, parentData: data3, parentDataProperty: i0, rootData })) {
                            vErrors = vErrors === null ? validate124.errors : vErrors.concat(validate124.errors);
                            errors = vErrors.length;
                          }
                          var valid1 = _errs10 === errors;
                          if (!valid1) {
                            break;
                          }
                        }
                      }
                    } else {
                      validate123.errors = [{ instancePath: instancePath + "/operations", keyword: "type", params: { type: "array" }, message: "must be array" }];
                      return false;
                    }
                  }
                  var valid0 = _errs8 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.resilience !== void 0) {
                    const _errs11 = errors;
                    if (!validate158(data.resilience, { instancePath: instancePath + "/resilience", parentData: data, parentDataProperty: "resilience", rootData })) {
                      vErrors = vErrors === null ? validate158.errors : vErrors.concat(validate158.errors);
                      errors = vErrors.length;
                    }
                    var valid0 = _errs11 === errors;
                  } else {
                    var valid0 = true;
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate123.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate123.errors = vErrors;
  return errors === 0;
}
function validate170(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.processingTime === void 0 && (missing0 = "processingTime") || data.errorProbability === void 0 && (missing0 = "errorProbability")) {
        validate170.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "processingTime" || key0 === "errorProbability")) {
            validate170.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.processingTime !== void 0) {
            const _errs2 = errors;
            if (!validate101(data.processingTime, { instancePath: instancePath + "/processingTime", parentData: data, parentDataProperty: "processingTime", rootData })) {
              vErrors = vErrors === null ? validate101.errors : vErrors.concat(validate101.errors);
              errors = vErrors.length;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.errorProbability !== void 0) {
              const _errs3 = errors;
              if (!validate165(data.errorProbability, { instancePath: instancePath + "/errorProbability", parentData: data, parentDataProperty: "errorProbability", rootData })) {
                vErrors = vErrors === null ? validate165.errors : vErrors.concat(validate165.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
          }
        }
      }
    } else {
      validate170.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate170.errors = vErrors;
  return errors === 0;
}
function validate116(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.kind === void 0 && (missing0 = "kind") || data.id === void 0 && (missing0 = "id") || data.name === void 0 && (missing0 = "name") || data.slug === void 0 && (missing0 = "slug") || data.spec === void 0 && (missing0 = "spec")) {
        validate116.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!func1.call(schema45.properties, key0)) {
            validate116.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.kind !== void 0) {
            const _errs2 = errors;
            if ("service" !== data.kind) {
              validate116.errors = [{ instancePath: instancePath + "/kind", keyword: "const", params: { allowedValue: "service" }, message: "must be equal to constant" }];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.id !== void 0) {
              const _errs3 = errors;
              if (!validate53(data.id, { instancePath: instancePath + "/id", parentData: data, parentDataProperty: "id", rootData })) {
                vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.name !== void 0) {
                const _errs4 = errors;
                if (!validate55(data.name, { instancePath: instancePath + "/name", parentData: data, parentDataProperty: "name", rootData })) {
                  vErrors = vErrors === null ? validate55.errors : vErrors.concat(validate55.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.slug !== void 0) {
                  const _errs5 = errors;
                  if (!validate73(data.slug, { instancePath: instancePath + "/slug", parentData: data, parentDataProperty: "slug", rootData })) {
                    vErrors = vErrors === null ? validate73.errors : vErrors.concat(validate73.errors);
                    errors = vErrors.length;
                  }
                  var valid0 = _errs5 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.groupId !== void 0) {
                    const _errs6 = errors;
                    if (!validate53(data.groupId, { instancePath: instancePath + "/groupId", parentData: data, parentDataProperty: "groupId", rootData })) {
                      vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                      errors = vErrors.length;
                    }
                    var valid0 = _errs6 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.color !== void 0) {
                      const _errs7 = errors;
                      if (!validate76(data.color, { instancePath: instancePath + "/color", parentData: data, parentDataProperty: "color", rootData })) {
                        vErrors = vErrors === null ? validate76.errors : vErrors.concat(validate76.errors);
                        errors = vErrors.length;
                      }
                      var valid0 = _errs7 === errors;
                    } else {
                      var valid0 = true;
                    }
                    if (valid0) {
                      if (data.style !== void 0) {
                        const _errs8 = errors;
                        if (!validate78(data.style, { instancePath: instancePath + "/style", parentData: data, parentDataProperty: "style", rootData })) {
                          vErrors = vErrors === null ? validate78.errors : vErrors.concat(validate78.errors);
                          errors = vErrors.length;
                        }
                        var valid0 = _errs8 === errors;
                      } else {
                        var valid0 = true;
                      }
                      if (valid0) {
                        if (data.spec !== void 0) {
                          const _errs9 = errors;
                          if (!validate123(data.spec, { instancePath: instancePath + "/spec", parentData: data, parentDataProperty: "spec", rootData })) {
                            vErrors = vErrors === null ? validate123.errors : vErrors.concat(validate123.errors);
                            errors = vErrors.length;
                          }
                          var valid0 = _errs9 === errors;
                        } else {
                          var valid0 = true;
                        }
                        if (valid0) {
                          if (data.sim !== void 0) {
                            const _errs10 = errors;
                            if (!validate170(data.sim, { instancePath: instancePath + "/sim", parentData: data, parentDataProperty: "sim", rootData })) {
                              vErrors = vErrors === null ? validate170.errors : vErrors.concat(validate170.errors);
                              errors = vErrors.length;
                            }
                            var valid0 = _errs10 === errors;
                          } else {
                            var valid0 = true;
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate116.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate116.errors = vErrors;
  return errors === 0;
}
var schema64 = { "type": "object", "additionalProperties": false, "required": ["kind", "id", "name", "slug", "spec"], "properties": { "kind": { "const": "worker" }, "id": { "$ref": "#/$defs/Id" }, "name": { "$ref": "#/$defs/DisplayName" }, "slug": { "$ref": "#/$defs/Slug" }, "groupId": { "$ref": "#/$defs/Id" }, "color": { "$ref": "#/$defs/ColorToken" }, "style": { "$ref": "#/$defs/LabelStyle" }, "spec": { "$ref": "#/$defs/WorkerSpec" }, "sim": { "$ref": "#/$defs/ProcessingSim" } } };
function validate181(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.operations === void 0 && (missing0 = "operations")) {
        validate181.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "replicas" || key0 === "concurrency" || key0 === "operations" || key0 === "resilience")) {
            validate181.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.replicas !== void 0) {
            let data0 = data.replicas;
            const _errs2 = errors;
            if (!(typeof data0 == "number" && (!(data0 % 1) && !isNaN(data0)) && isFinite(data0))) {
              validate181.errors = [{ instancePath: instancePath + "/replicas", keyword: "type", params: { type: "integer" }, message: "must be integer" }];
              return false;
            }
            if (errors === _errs2) {
              if (typeof data0 == "number" && isFinite(data0)) {
                if (data0 > 50 || isNaN(data0)) {
                  validate181.errors = [{ instancePath: instancePath + "/replicas", keyword: "maximum", params: { comparison: "<=", limit: 50 }, message: "must be <= 50" }];
                  return false;
                } else {
                  if (data0 < 1 || isNaN(data0)) {
                    validate181.errors = [{ instancePath: instancePath + "/replicas", keyword: "minimum", params: { comparison: ">=", limit: 1 }, message: "must be >= 1" }];
                    return false;
                  }
                }
              }
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.concurrency !== void 0) {
              let data1 = data.concurrency;
              const _errs4 = errors;
              if (!(typeof data1 == "number" && (!(data1 % 1) && !isNaN(data1)) && isFinite(data1))) {
                validate181.errors = [{ instancePath: instancePath + "/concurrency", keyword: "type", params: { type: "integer" }, message: "must be integer" }];
                return false;
              }
              if (errors === _errs4) {
                if (typeof data1 == "number" && isFinite(data1)) {
                  if (data1 > 1024 || isNaN(data1)) {
                    validate181.errors = [{ instancePath: instancePath + "/concurrency", keyword: "maximum", params: { comparison: "<=", limit: 1024 }, message: "must be <= 1024" }];
                    return false;
                  } else {
                    if (data1 < 1 || isNaN(data1)) {
                      validate181.errors = [{ instancePath: instancePath + "/concurrency", keyword: "minimum", params: { comparison: ">=", limit: 1 }, message: "must be >= 1" }];
                      return false;
                    }
                  }
                }
              }
              var valid0 = _errs4 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.operations !== void 0) {
                let data2 = data.operations;
                const _errs6 = errors;
                if (errors === _errs6) {
                  if (Array.isArray(data2)) {
                    if (data2.length > 32) {
                      validate181.errors = [{ instancePath: instancePath + "/operations", keyword: "maxItems", params: { limit: 32 }, message: "must NOT have more than 32 items" }];
                      return false;
                    } else {
                      var valid1 = true;
                      const len0 = data2.length;
                      for (let i0 = 0; i0 < len0; i0++) {
                        const _errs8 = errors;
                        if (!validate124(data2[i0], { instancePath: instancePath + "/operations/" + i0, parentData: data2, parentDataProperty: i0, rootData })) {
                          vErrors = vErrors === null ? validate124.errors : vErrors.concat(validate124.errors);
                          errors = vErrors.length;
                        }
                        var valid1 = _errs8 === errors;
                        if (!valid1) {
                          break;
                        }
                      }
                    }
                  } else {
                    validate181.errors = [{ instancePath: instancePath + "/operations", keyword: "type", params: { type: "array" }, message: "must be array" }];
                    return false;
                  }
                }
                var valid0 = _errs6 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.resilience !== void 0) {
                  const _errs9 = errors;
                  if (!validate158(data.resilience, { instancePath: instancePath + "/resilience", parentData: data, parentDataProperty: "resilience", rootData })) {
                    vErrors = vErrors === null ? validate158.errors : vErrors.concat(validate158.errors);
                    errors = vErrors.length;
                  }
                  var valid0 = _errs9 === errors;
                } else {
                  var valid0 = true;
                }
              }
            }
          }
        }
      }
    } else {
      validate181.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate181.errors = vErrors;
  return errors === 0;
}
function validate174(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.kind === void 0 && (missing0 = "kind") || data.id === void 0 && (missing0 = "id") || data.name === void 0 && (missing0 = "name") || data.slug === void 0 && (missing0 = "slug") || data.spec === void 0 && (missing0 = "spec")) {
        validate174.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!func1.call(schema64.properties, key0)) {
            validate174.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.kind !== void 0) {
            const _errs2 = errors;
            if ("worker" !== data.kind) {
              validate174.errors = [{ instancePath: instancePath + "/kind", keyword: "const", params: { allowedValue: "worker" }, message: "must be equal to constant" }];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.id !== void 0) {
              const _errs3 = errors;
              if (!validate53(data.id, { instancePath: instancePath + "/id", parentData: data, parentDataProperty: "id", rootData })) {
                vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.name !== void 0) {
                const _errs4 = errors;
                if (!validate55(data.name, { instancePath: instancePath + "/name", parentData: data, parentDataProperty: "name", rootData })) {
                  vErrors = vErrors === null ? validate55.errors : vErrors.concat(validate55.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.slug !== void 0) {
                  const _errs5 = errors;
                  if (!validate73(data.slug, { instancePath: instancePath + "/slug", parentData: data, parentDataProperty: "slug", rootData })) {
                    vErrors = vErrors === null ? validate73.errors : vErrors.concat(validate73.errors);
                    errors = vErrors.length;
                  }
                  var valid0 = _errs5 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.groupId !== void 0) {
                    const _errs6 = errors;
                    if (!validate53(data.groupId, { instancePath: instancePath + "/groupId", parentData: data, parentDataProperty: "groupId", rootData })) {
                      vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                      errors = vErrors.length;
                    }
                    var valid0 = _errs6 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.color !== void 0) {
                      const _errs7 = errors;
                      if (!validate76(data.color, { instancePath: instancePath + "/color", parentData: data, parentDataProperty: "color", rootData })) {
                        vErrors = vErrors === null ? validate76.errors : vErrors.concat(validate76.errors);
                        errors = vErrors.length;
                      }
                      var valid0 = _errs7 === errors;
                    } else {
                      var valid0 = true;
                    }
                    if (valid0) {
                      if (data.style !== void 0) {
                        const _errs8 = errors;
                        if (!validate78(data.style, { instancePath: instancePath + "/style", parentData: data, parentDataProperty: "style", rootData })) {
                          vErrors = vErrors === null ? validate78.errors : vErrors.concat(validate78.errors);
                          errors = vErrors.length;
                        }
                        var valid0 = _errs8 === errors;
                      } else {
                        var valid0 = true;
                      }
                      if (valid0) {
                        if (data.spec !== void 0) {
                          const _errs9 = errors;
                          if (!validate181(data.spec, { instancePath: instancePath + "/spec", parentData: data, parentDataProperty: "spec", rootData })) {
                            vErrors = vErrors === null ? validate181.errors : vErrors.concat(validate181.errors);
                            errors = vErrors.length;
                          }
                          var valid0 = _errs9 === errors;
                        } else {
                          var valid0 = true;
                        }
                        if (valid0) {
                          if (data.sim !== void 0) {
                            const _errs10 = errors;
                            if (!validate170(data.sim, { instancePath: instancePath + "/sim", parentData: data, parentDataProperty: "sim", rootData })) {
                              vErrors = vErrors === null ? validate170.errors : vErrors.concat(validate170.errors);
                              errors = vErrors.length;
                            }
                            var valid0 = _errs10 === errors;
                          } else {
                            var valid0 = true;
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate174.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate174.errors = vErrors;
  return errors === 0;
}
var schema66 = { "type": "object", "additionalProperties": false, "required": ["kind", "id", "name", "slug", "spec"], "properties": { "kind": { "const": "broker" }, "id": { "$ref": "#/$defs/Id" }, "name": { "$ref": "#/$defs/DisplayName" }, "slug": { "$ref": "#/$defs/Slug" }, "groupId": { "$ref": "#/$defs/Id" }, "color": { "$ref": "#/$defs/ColorToken" }, "style": { "$ref": "#/$defs/LabelStyle" }, "spec": { "$ref": "#/$defs/BrokerSpec" }, "sim": { "$ref": "#/$defs/BrokerSim" } } };
var schema67 = { "type": "object", "additionalProperties": false, "required": ["delivery", "ordering", "channels"], "properties": { "delivery": { "const": "at-least-once" }, "ordering": { "type": "string", "enum": ["none", "per-key"] }, "channels": { "type": "array", "minItems": 1, "maxItems": 32, "items": { "$ref": "#/$defs/Channel" } } } };
var schema68 = { "type": "object", "additionalProperties": false, "required": ["id", "name", "type", "maxDeliveries", "deadLetter"], "properties": { "id": { "$ref": "#/$defs/Id" }, "name": { "type": "string", "maxLength": 64, "pattern": "^[a-z][a-z0-9]*([.-][a-z0-9]+)*$" }, "type": { "type": "string", "enum": ["queue", "topic"] }, "capacity": { "type": "integer", "minimum": 1, "maximum": 1e6 }, "overflow": { "type": "string", "enum": ["reject", "drop-oldest"] }, "maxDeliveries": { "type": "integer", "minimum": 1, "maximum": 100 }, "deadLetter": { "type": "boolean" } } };
var pattern11 = new RegExp("^[a-z][a-z0-9]*([.-][a-z0-9]+)*$", "u");
function validate194(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.id === void 0 && (missing0 = "id") || data.name === void 0 && (missing0 = "name") || data.type === void 0 && (missing0 = "type") || data.maxDeliveries === void 0 && (missing0 = "maxDeliveries") || data.deadLetter === void 0 && (missing0 = "deadLetter")) {
        validate194.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "id" || key0 === "name" || key0 === "type" || key0 === "capacity" || key0 === "overflow" || key0 === "maxDeliveries" || key0 === "deadLetter")) {
            validate194.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.id !== void 0) {
            const _errs2 = errors;
            if (!validate53(data.id, { instancePath: instancePath + "/id", parentData: data, parentDataProperty: "id", rootData })) {
              vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
              errors = vErrors.length;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.name !== void 0) {
              let data1 = data.name;
              const _errs3 = errors;
              if (errors === _errs3) {
                if (typeof data1 === "string") {
                  if (func2(data1) > 64) {
                    validate194.errors = [{ instancePath: instancePath + "/name", keyword: "maxLength", params: { limit: 64 }, message: "must NOT have more than 64 characters" }];
                    return false;
                  } else {
                    if (!pattern11.test(data1)) {
                      validate194.errors = [{ instancePath: instancePath + "/name", keyword: "pattern", params: { pattern: "^[a-z][a-z0-9]*([.-][a-z0-9]+)*$" }, message: 'must match pattern "^[a-z][a-z0-9]*([.-][a-z0-9]+)*$"' }];
                      return false;
                    }
                  }
                } else {
                  validate194.errors = [{ instancePath: instancePath + "/name", keyword: "type", params: { type: "string" }, message: "must be string" }];
                  return false;
                }
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.type !== void 0) {
                let data2 = data.type;
                const _errs5 = errors;
                if (typeof data2 !== "string") {
                  validate194.errors = [{ instancePath: instancePath + "/type", keyword: "type", params: { type: "string" }, message: "must be string" }];
                  return false;
                }
                if (!(data2 === "queue" || data2 === "topic")) {
                  validate194.errors = [{ instancePath: instancePath + "/type", keyword: "enum", params: { allowedValues: schema68.properties.type.enum }, message: "must be equal to one of the allowed values" }];
                  return false;
                }
                var valid0 = _errs5 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.capacity !== void 0) {
                  let data3 = data.capacity;
                  const _errs7 = errors;
                  if (!(typeof data3 == "number" && (!(data3 % 1) && !isNaN(data3)) && isFinite(data3))) {
                    validate194.errors = [{ instancePath: instancePath + "/capacity", keyword: "type", params: { type: "integer" }, message: "must be integer" }];
                    return false;
                  }
                  if (errors === _errs7) {
                    if (typeof data3 == "number" && isFinite(data3)) {
                      if (data3 > 1e6 || isNaN(data3)) {
                        validate194.errors = [{ instancePath: instancePath + "/capacity", keyword: "maximum", params: { comparison: "<=", limit: 1e6 }, message: "must be <= 1000000" }];
                        return false;
                      } else {
                        if (data3 < 1 || isNaN(data3)) {
                          validate194.errors = [{ instancePath: instancePath + "/capacity", keyword: "minimum", params: { comparison: ">=", limit: 1 }, message: "must be >= 1" }];
                          return false;
                        }
                      }
                    }
                  }
                  var valid0 = _errs7 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.overflow !== void 0) {
                    let data4 = data.overflow;
                    const _errs9 = errors;
                    if (typeof data4 !== "string") {
                      validate194.errors = [{ instancePath: instancePath + "/overflow", keyword: "type", params: { type: "string" }, message: "must be string" }];
                      return false;
                    }
                    if (!(data4 === "reject" || data4 === "drop-oldest")) {
                      validate194.errors = [{ instancePath: instancePath + "/overflow", keyword: "enum", params: { allowedValues: schema68.properties.overflow.enum }, message: "must be equal to one of the allowed values" }];
                      return false;
                    }
                    var valid0 = _errs9 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.maxDeliveries !== void 0) {
                      let data5 = data.maxDeliveries;
                      const _errs11 = errors;
                      if (!(typeof data5 == "number" && (!(data5 % 1) && !isNaN(data5)) && isFinite(data5))) {
                        validate194.errors = [{ instancePath: instancePath + "/maxDeliveries", keyword: "type", params: { type: "integer" }, message: "must be integer" }];
                        return false;
                      }
                      if (errors === _errs11) {
                        if (typeof data5 == "number" && isFinite(data5)) {
                          if (data5 > 100 || isNaN(data5)) {
                            validate194.errors = [{ instancePath: instancePath + "/maxDeliveries", keyword: "maximum", params: { comparison: "<=", limit: 100 }, message: "must be <= 100" }];
                            return false;
                          } else {
                            if (data5 < 1 || isNaN(data5)) {
                              validate194.errors = [{ instancePath: instancePath + "/maxDeliveries", keyword: "minimum", params: { comparison: ">=", limit: 1 }, message: "must be >= 1" }];
                              return false;
                            }
                          }
                        }
                      }
                      var valid0 = _errs11 === errors;
                    } else {
                      var valid0 = true;
                    }
                    if (valid0) {
                      if (data.deadLetter !== void 0) {
                        const _errs13 = errors;
                        if (typeof data.deadLetter !== "boolean") {
                          validate194.errors = [{ instancePath: instancePath + "/deadLetter", keyword: "type", params: { type: "boolean" }, message: "must be boolean" }];
                          return false;
                        }
                        var valid0 = _errs13 === errors;
                      } else {
                        var valid0 = true;
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate194.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate194.errors = vErrors;
  return errors === 0;
}
function validate193(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.delivery === void 0 && (missing0 = "delivery") || data.ordering === void 0 && (missing0 = "ordering") || data.channels === void 0 && (missing0 = "channels")) {
        validate193.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "delivery" || key0 === "ordering" || key0 === "channels")) {
            validate193.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.delivery !== void 0) {
            const _errs2 = errors;
            if ("at-least-once" !== data.delivery) {
              validate193.errors = [{ instancePath: instancePath + "/delivery", keyword: "const", params: { allowedValue: "at-least-once" }, message: "must be equal to constant" }];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.ordering !== void 0) {
              let data1 = data.ordering;
              const _errs3 = errors;
              if (typeof data1 !== "string") {
                validate193.errors = [{ instancePath: instancePath + "/ordering", keyword: "type", params: { type: "string" }, message: "must be string" }];
                return false;
              }
              if (!(data1 === "none" || data1 === "per-key")) {
                validate193.errors = [{ instancePath: instancePath + "/ordering", keyword: "enum", params: { allowedValues: schema67.properties.ordering.enum }, message: "must be equal to one of the allowed values" }];
                return false;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.channels !== void 0) {
                let data2 = data.channels;
                const _errs5 = errors;
                if (errors === _errs5) {
                  if (Array.isArray(data2)) {
                    if (data2.length > 32) {
                      validate193.errors = [{ instancePath: instancePath + "/channels", keyword: "maxItems", params: { limit: 32 }, message: "must NOT have more than 32 items" }];
                      return false;
                    } else {
                      if (data2.length < 1) {
                        validate193.errors = [{ instancePath: instancePath + "/channels", keyword: "minItems", params: { limit: 1 }, message: "must NOT have fewer than 1 items" }];
                        return false;
                      } else {
                        var valid1 = true;
                        const len0 = data2.length;
                        for (let i0 = 0; i0 < len0; i0++) {
                          const _errs7 = errors;
                          if (!validate194(data2[i0], { instancePath: instancePath + "/channels/" + i0, parentData: data2, parentDataProperty: i0, rootData })) {
                            vErrors = vErrors === null ? validate194.errors : vErrors.concat(validate194.errors);
                            errors = vErrors.length;
                          }
                          var valid1 = _errs7 === errors;
                          if (!valid1) {
                            break;
                          }
                        }
                      }
                    }
                  } else {
                    validate193.errors = [{ instancePath: instancePath + "/channels", keyword: "type", params: { type: "array" }, message: "must be array" }];
                    return false;
                  }
                }
                var valid0 = _errs5 === errors;
              } else {
                var valid0 = true;
              }
            }
          }
        }
      }
    } else {
      validate193.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate193.errors = vErrors;
  return errors === 0;
}
function validate198(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.deliveryLatency === void 0 && (missing0 = "deliveryLatency")) {
        validate198.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "deliveryLatency")) {
            validate198.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.deliveryLatency !== void 0) {
            if (!validate101(data.deliveryLatency, { instancePath: instancePath + "/deliveryLatency", parentData: data, parentDataProperty: "deliveryLatency", rootData })) {
              vErrors = vErrors === null ? validate101.errors : vErrors.concat(validate101.errors);
              errors = vErrors.length;
            }
          }
        }
      }
    } else {
      validate198.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate198.errors = vErrors;
  return errors === 0;
}
function validate186(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.kind === void 0 && (missing0 = "kind") || data.id === void 0 && (missing0 = "id") || data.name === void 0 && (missing0 = "name") || data.slug === void 0 && (missing0 = "slug") || data.spec === void 0 && (missing0 = "spec")) {
        validate186.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!func1.call(schema66.properties, key0)) {
            validate186.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.kind !== void 0) {
            const _errs2 = errors;
            if ("broker" !== data.kind) {
              validate186.errors = [{ instancePath: instancePath + "/kind", keyword: "const", params: { allowedValue: "broker" }, message: "must be equal to constant" }];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.id !== void 0) {
              const _errs3 = errors;
              if (!validate53(data.id, { instancePath: instancePath + "/id", parentData: data, parentDataProperty: "id", rootData })) {
                vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.name !== void 0) {
                const _errs4 = errors;
                if (!validate55(data.name, { instancePath: instancePath + "/name", parentData: data, parentDataProperty: "name", rootData })) {
                  vErrors = vErrors === null ? validate55.errors : vErrors.concat(validate55.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.slug !== void 0) {
                  const _errs5 = errors;
                  if (!validate73(data.slug, { instancePath: instancePath + "/slug", parentData: data, parentDataProperty: "slug", rootData })) {
                    vErrors = vErrors === null ? validate73.errors : vErrors.concat(validate73.errors);
                    errors = vErrors.length;
                  }
                  var valid0 = _errs5 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.groupId !== void 0) {
                    const _errs6 = errors;
                    if (!validate53(data.groupId, { instancePath: instancePath + "/groupId", parentData: data, parentDataProperty: "groupId", rootData })) {
                      vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                      errors = vErrors.length;
                    }
                    var valid0 = _errs6 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.color !== void 0) {
                      const _errs7 = errors;
                      if (!validate76(data.color, { instancePath: instancePath + "/color", parentData: data, parentDataProperty: "color", rootData })) {
                        vErrors = vErrors === null ? validate76.errors : vErrors.concat(validate76.errors);
                        errors = vErrors.length;
                      }
                      var valid0 = _errs7 === errors;
                    } else {
                      var valid0 = true;
                    }
                    if (valid0) {
                      if (data.style !== void 0) {
                        const _errs8 = errors;
                        if (!validate78(data.style, { instancePath: instancePath + "/style", parentData: data, parentDataProperty: "style", rootData })) {
                          vErrors = vErrors === null ? validate78.errors : vErrors.concat(validate78.errors);
                          errors = vErrors.length;
                        }
                        var valid0 = _errs8 === errors;
                      } else {
                        var valid0 = true;
                      }
                      if (valid0) {
                        if (data.spec !== void 0) {
                          const _errs9 = errors;
                          if (!validate193(data.spec, { instancePath: instancePath + "/spec", parentData: data, parentDataProperty: "spec", rootData })) {
                            vErrors = vErrors === null ? validate193.errors : vErrors.concat(validate193.errors);
                            errors = vErrors.length;
                          }
                          var valid0 = _errs9 === errors;
                        } else {
                          var valid0 = true;
                        }
                        if (valid0) {
                          if (data.sim !== void 0) {
                            const _errs10 = errors;
                            if (!validate198(data.sim, { instancePath: instancePath + "/sim", parentData: data, parentDataProperty: "sim", rootData })) {
                              vErrors = vErrors === null ? validate198.errors : vErrors.concat(validate198.errors);
                              errors = vErrors.length;
                            }
                            var valid0 = _errs10 === errors;
                          } else {
                            var valid0 = true;
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate186.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate186.errors = vErrors;
  return errors === 0;
}
var schema70 = { "type": "object", "additionalProperties": false, "required": ["kind", "id", "name", "slug", "spec"], "properties": { "kind": { "const": "database" }, "id": { "$ref": "#/$defs/Id" }, "name": { "$ref": "#/$defs/DisplayName" }, "slug": { "$ref": "#/$defs/Slug" }, "groupId": { "$ref": "#/$defs/Id" }, "color": { "$ref": "#/$defs/ColorToken" }, "style": { "$ref": "#/$defs/LabelStyle" }, "spec": { "$ref": "#/$defs/DatabaseSpec" }, "sim": { "$ref": "#/$defs/DatabaseSim" } } };
var schema71 = { "type": "object", "additionalProperties": false, "required": ["family"], "properties": { "family": { "type": "string", "enum": ["postgresql", "sqlserver"] }, "poolSize": { "type": "integer", "minimum": 1, "maximum": 1e3 } } };
function validate208(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.family === void 0 && (missing0 = "family")) {
        validate208.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "family" || key0 === "poolSize")) {
            validate208.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.family !== void 0) {
            let data0 = data.family;
            const _errs2 = errors;
            if (typeof data0 !== "string") {
              validate208.errors = [{ instancePath: instancePath + "/family", keyword: "type", params: { type: "string" }, message: "must be string" }];
              return false;
            }
            if (!(data0 === "postgresql" || data0 === "sqlserver")) {
              validate208.errors = [{ instancePath: instancePath + "/family", keyword: "enum", params: { allowedValues: schema71.properties.family.enum }, message: "must be equal to one of the allowed values" }];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.poolSize !== void 0) {
              let data1 = data.poolSize;
              const _errs4 = errors;
              if (!(typeof data1 == "number" && (!(data1 % 1) && !isNaN(data1)) && isFinite(data1))) {
                validate208.errors = [{ instancePath: instancePath + "/poolSize", keyword: "type", params: { type: "integer" }, message: "must be integer" }];
                return false;
              }
              if (errors === _errs4) {
                if (typeof data1 == "number" && isFinite(data1)) {
                  if (data1 > 1e3 || isNaN(data1)) {
                    validate208.errors = [{ instancePath: instancePath + "/poolSize", keyword: "maximum", params: { comparison: "<=", limit: 1e3 }, message: "must be <= 1000" }];
                    return false;
                  } else {
                    if (data1 < 1 || isNaN(data1)) {
                      validate208.errors = [{ instancePath: instancePath + "/poolSize", keyword: "minimum", params: { comparison: ">=", limit: 1 }, message: "must be >= 1" }];
                      return false;
                    }
                  }
                }
              }
              var valid0 = _errs4 === errors;
            } else {
              var valid0 = true;
            }
          }
        }
      }
    } else {
      validate208.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate208.errors = vErrors;
  return errors === 0;
}
function validate210(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.readLatency === void 0 && (missing0 = "readLatency") || data.writeLatency === void 0 && (missing0 = "writeLatency")) {
        validate210.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "readLatency" || key0 === "writeLatency")) {
            validate210.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.readLatency !== void 0) {
            const _errs2 = errors;
            if (!validate101(data.readLatency, { instancePath: instancePath + "/readLatency", parentData: data, parentDataProperty: "readLatency", rootData })) {
              vErrors = vErrors === null ? validate101.errors : vErrors.concat(validate101.errors);
              errors = vErrors.length;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.writeLatency !== void 0) {
              const _errs3 = errors;
              if (!validate101(data.writeLatency, { instancePath: instancePath + "/writeLatency", parentData: data, parentDataProperty: "writeLatency", rootData })) {
                vErrors = vErrors === null ? validate101.errors : vErrors.concat(validate101.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
          }
        }
      }
    } else {
      validate210.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate210.errors = vErrors;
  return errors === 0;
}
function validate201(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.kind === void 0 && (missing0 = "kind") || data.id === void 0 && (missing0 = "id") || data.name === void 0 && (missing0 = "name") || data.slug === void 0 && (missing0 = "slug") || data.spec === void 0 && (missing0 = "spec")) {
        validate201.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!func1.call(schema70.properties, key0)) {
            validate201.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.kind !== void 0) {
            const _errs2 = errors;
            if ("database" !== data.kind) {
              validate201.errors = [{ instancePath: instancePath + "/kind", keyword: "const", params: { allowedValue: "database" }, message: "must be equal to constant" }];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.id !== void 0) {
              const _errs3 = errors;
              if (!validate53(data.id, { instancePath: instancePath + "/id", parentData: data, parentDataProperty: "id", rootData })) {
                vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.name !== void 0) {
                const _errs4 = errors;
                if (!validate55(data.name, { instancePath: instancePath + "/name", parentData: data, parentDataProperty: "name", rootData })) {
                  vErrors = vErrors === null ? validate55.errors : vErrors.concat(validate55.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.slug !== void 0) {
                  const _errs5 = errors;
                  if (!validate73(data.slug, { instancePath: instancePath + "/slug", parentData: data, parentDataProperty: "slug", rootData })) {
                    vErrors = vErrors === null ? validate73.errors : vErrors.concat(validate73.errors);
                    errors = vErrors.length;
                  }
                  var valid0 = _errs5 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.groupId !== void 0) {
                    const _errs6 = errors;
                    if (!validate53(data.groupId, { instancePath: instancePath + "/groupId", parentData: data, parentDataProperty: "groupId", rootData })) {
                      vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                      errors = vErrors.length;
                    }
                    var valid0 = _errs6 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.color !== void 0) {
                      const _errs7 = errors;
                      if (!validate76(data.color, { instancePath: instancePath + "/color", parentData: data, parentDataProperty: "color", rootData })) {
                        vErrors = vErrors === null ? validate76.errors : vErrors.concat(validate76.errors);
                        errors = vErrors.length;
                      }
                      var valid0 = _errs7 === errors;
                    } else {
                      var valid0 = true;
                    }
                    if (valid0) {
                      if (data.style !== void 0) {
                        const _errs8 = errors;
                        if (!validate78(data.style, { instancePath: instancePath + "/style", parentData: data, parentDataProperty: "style", rootData })) {
                          vErrors = vErrors === null ? validate78.errors : vErrors.concat(validate78.errors);
                          errors = vErrors.length;
                        }
                        var valid0 = _errs8 === errors;
                      } else {
                        var valid0 = true;
                      }
                      if (valid0) {
                        if (data.spec !== void 0) {
                          const _errs9 = errors;
                          if (!validate208(data.spec, { instancePath: instancePath + "/spec", parentData: data, parentDataProperty: "spec", rootData })) {
                            vErrors = vErrors === null ? validate208.errors : vErrors.concat(validate208.errors);
                            errors = vErrors.length;
                          }
                          var valid0 = _errs9 === errors;
                        } else {
                          var valid0 = true;
                        }
                        if (valid0) {
                          if (data.sim !== void 0) {
                            const _errs10 = errors;
                            if (!validate210(data.sim, { instancePath: instancePath + "/sim", parentData: data, parentDataProperty: "sim", rootData })) {
                              vErrors = vErrors === null ? validate210.errors : vErrors.concat(validate210.errors);
                              errors = vErrors.length;
                            }
                            var valid0 = _errs10 === errors;
                          } else {
                            var valid0 = true;
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate201.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate201.errors = vErrors;
  return errors === 0;
}
var schema73 = { "type": "object", "additionalProperties": false, "required": ["kind", "id", "name", "slug", "spec"], "properties": { "kind": { "const": "cache" }, "id": { "$ref": "#/$defs/Id" }, "name": { "$ref": "#/$defs/DisplayName" }, "slug": { "$ref": "#/$defs/Slug" }, "groupId": { "$ref": "#/$defs/Id" }, "color": { "$ref": "#/$defs/ColorToken" }, "style": { "$ref": "#/$defs/LabelStyle" }, "spec": { "$ref": "#/$defs/CacheSpec" }, "sim": { "$ref": "#/$defs/CacheSim" } } };
function validate221(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.family === void 0 && (missing0 = "family")) {
        validate221.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "family" || key0 === "ttlMs")) {
            validate221.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.family !== void 0) {
            const _errs2 = errors;
            if ("redis-compatible" !== data.family) {
              validate221.errors = [{ instancePath: instancePath + "/family", keyword: "const", params: { allowedValue: "redis-compatible" }, message: "must be equal to constant" }];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.ttlMs !== void 0) {
              let data1 = data.ttlMs;
              const _errs3 = errors;
              if (!(typeof data1 == "number" && (!(data1 % 1) && !isNaN(data1)) && isFinite(data1))) {
                validate221.errors = [{ instancePath: instancePath + "/ttlMs", keyword: "type", params: { type: "integer" }, message: "must be integer" }];
                return false;
              }
              if (errors === _errs3) {
                if (typeof data1 == "number" && isFinite(data1)) {
                  if (data1 > 6048e5 || isNaN(data1)) {
                    validate221.errors = [{ instancePath: instancePath + "/ttlMs", keyword: "maximum", params: { comparison: "<=", limit: 6048e5 }, message: "must be <= 604800000" }];
                    return false;
                  } else {
                    if (data1 < 1 || isNaN(data1)) {
                      validate221.errors = [{ instancePath: instancePath + "/ttlMs", keyword: "minimum", params: { comparison: ">=", limit: 1 }, message: "must be >= 1" }];
                      return false;
                    }
                  }
                }
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
          }
        }
      }
    } else {
      validate221.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate221.errors = vErrors;
  return errors === 0;
}
function validate223(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.latency === void 0 && (missing0 = "latency") || data.hitProbability === void 0 && (missing0 = "hitProbability")) {
        validate223.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "latency" || key0 === "hitProbability")) {
            validate223.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.latency !== void 0) {
            const _errs2 = errors;
            if (!validate101(data.latency, { instancePath: instancePath + "/latency", parentData: data, parentDataProperty: "latency", rootData })) {
              vErrors = vErrors === null ? validate101.errors : vErrors.concat(validate101.errors);
              errors = vErrors.length;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.hitProbability !== void 0) {
              const _errs3 = errors;
              if (!validate165(data.hitProbability, { instancePath: instancePath + "/hitProbability", parentData: data, parentDataProperty: "hitProbability", rootData })) {
                vErrors = vErrors === null ? validate165.errors : vErrors.concat(validate165.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
          }
        }
      }
    } else {
      validate223.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate223.errors = vErrors;
  return errors === 0;
}
function validate214(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.kind === void 0 && (missing0 = "kind") || data.id === void 0 && (missing0 = "id") || data.name === void 0 && (missing0 = "name") || data.slug === void 0 && (missing0 = "slug") || data.spec === void 0 && (missing0 = "spec")) {
        validate214.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!func1.call(schema73.properties, key0)) {
            validate214.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.kind !== void 0) {
            const _errs2 = errors;
            if ("cache" !== data.kind) {
              validate214.errors = [{ instancePath: instancePath + "/kind", keyword: "const", params: { allowedValue: "cache" }, message: "must be equal to constant" }];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.id !== void 0) {
              const _errs3 = errors;
              if (!validate53(data.id, { instancePath: instancePath + "/id", parentData: data, parentDataProperty: "id", rootData })) {
                vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.name !== void 0) {
                const _errs4 = errors;
                if (!validate55(data.name, { instancePath: instancePath + "/name", parentData: data, parentDataProperty: "name", rootData })) {
                  vErrors = vErrors === null ? validate55.errors : vErrors.concat(validate55.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.slug !== void 0) {
                  const _errs5 = errors;
                  if (!validate73(data.slug, { instancePath: instancePath + "/slug", parentData: data, parentDataProperty: "slug", rootData })) {
                    vErrors = vErrors === null ? validate73.errors : vErrors.concat(validate73.errors);
                    errors = vErrors.length;
                  }
                  var valid0 = _errs5 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.groupId !== void 0) {
                    const _errs6 = errors;
                    if (!validate53(data.groupId, { instancePath: instancePath + "/groupId", parentData: data, parentDataProperty: "groupId", rootData })) {
                      vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                      errors = vErrors.length;
                    }
                    var valid0 = _errs6 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.color !== void 0) {
                      const _errs7 = errors;
                      if (!validate76(data.color, { instancePath: instancePath + "/color", parentData: data, parentDataProperty: "color", rootData })) {
                        vErrors = vErrors === null ? validate76.errors : vErrors.concat(validate76.errors);
                        errors = vErrors.length;
                      }
                      var valid0 = _errs7 === errors;
                    } else {
                      var valid0 = true;
                    }
                    if (valid0) {
                      if (data.style !== void 0) {
                        const _errs8 = errors;
                        if (!validate78(data.style, { instancePath: instancePath + "/style", parentData: data, parentDataProperty: "style", rootData })) {
                          vErrors = vErrors === null ? validate78.errors : vErrors.concat(validate78.errors);
                          errors = vErrors.length;
                        }
                        var valid0 = _errs8 === errors;
                      } else {
                        var valid0 = true;
                      }
                      if (valid0) {
                        if (data.spec !== void 0) {
                          const _errs9 = errors;
                          if (!validate221(data.spec, { instancePath: instancePath + "/spec", parentData: data, parentDataProperty: "spec", rootData })) {
                            vErrors = vErrors === null ? validate221.errors : vErrors.concat(validate221.errors);
                            errors = vErrors.length;
                          }
                          var valid0 = _errs9 === errors;
                        } else {
                          var valid0 = true;
                        }
                        if (valid0) {
                          if (data.sim !== void 0) {
                            const _errs10 = errors;
                            if (!validate223(data.sim, { instancePath: instancePath + "/sim", parentData: data, parentDataProperty: "sim", rootData })) {
                              vErrors = vErrors === null ? validate223.errors : vErrors.concat(validate223.errors);
                              errors = vErrors.length;
                            }
                            var valid0 = _errs10 === errors;
                          } else {
                            var valid0 = true;
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate214.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate214.errors = vErrors;
  return errors === 0;
}
var schema76 = { "type": "object", "additionalProperties": false, "required": ["kind", "id", "name", "slug", "spec"], "properties": { "kind": { "const": "external" }, "id": { "$ref": "#/$defs/Id" }, "name": { "$ref": "#/$defs/DisplayName" }, "slug": { "$ref": "#/$defs/Slug" }, "groupId": { "$ref": "#/$defs/Id" }, "color": { "$ref": "#/$defs/ColorToken" }, "style": { "$ref": "#/$defs/LabelStyle" }, "spec": { "$ref": "#/$defs/ExternalSpec" }, "sim": { "$ref": "#/$defs/ExternalSim" } } };
var pattern12 = new RegExp("^[A-Z][A-Z0-9_]{0,63}$", "u");
function validate234(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.baseUrlEnvVar === void 0 && (missing0 = "baseUrlEnvVar")) {
        validate234.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "baseUrlEnvVar")) {
            validate234.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.baseUrlEnvVar !== void 0) {
            let data0 = data.baseUrlEnvVar;
            const _errs2 = errors;
            if (errors === _errs2) {
              if (typeof data0 === "string") {
                if (!pattern12.test(data0)) {
                  validate234.errors = [{ instancePath: instancePath + "/baseUrlEnvVar", keyword: "pattern", params: { pattern: "^[A-Z][A-Z0-9_]{0,63}$" }, message: 'must match pattern "^[A-Z][A-Z0-9_]{0,63}$"' }];
                  return false;
                }
              } else {
                validate234.errors = [{ instancePath: instancePath + "/baseUrlEnvVar", keyword: "type", params: { type: "string" }, message: "must be string" }];
                return false;
              }
            }
          }
        }
      }
    } else {
      validate234.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate234.errors = vErrors;
  return errors === 0;
}
function validate236(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.latency === void 0 && (missing0 = "latency") || data.errorProbability === void 0 && (missing0 = "errorProbability")) {
        validate236.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "latency" || key0 === "errorProbability")) {
            validate236.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.latency !== void 0) {
            const _errs2 = errors;
            if (!validate101(data.latency, { instancePath: instancePath + "/latency", parentData: data, parentDataProperty: "latency", rootData })) {
              vErrors = vErrors === null ? validate101.errors : vErrors.concat(validate101.errors);
              errors = vErrors.length;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.errorProbability !== void 0) {
              const _errs3 = errors;
              if (!validate165(data.errorProbability, { instancePath: instancePath + "/errorProbability", parentData: data, parentDataProperty: "errorProbability", rootData })) {
                vErrors = vErrors === null ? validate165.errors : vErrors.concat(validate165.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
          }
        }
      }
    } else {
      validate236.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate236.errors = vErrors;
  return errors === 0;
}
function validate227(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.kind === void 0 && (missing0 = "kind") || data.id === void 0 && (missing0 = "id") || data.name === void 0 && (missing0 = "name") || data.slug === void 0 && (missing0 = "slug") || data.spec === void 0 && (missing0 = "spec")) {
        validate227.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!func1.call(schema76.properties, key0)) {
            validate227.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.kind !== void 0) {
            const _errs2 = errors;
            if ("external" !== data.kind) {
              validate227.errors = [{ instancePath: instancePath + "/kind", keyword: "const", params: { allowedValue: "external" }, message: "must be equal to constant" }];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.id !== void 0) {
              const _errs3 = errors;
              if (!validate53(data.id, { instancePath: instancePath + "/id", parentData: data, parentDataProperty: "id", rootData })) {
                vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.name !== void 0) {
                const _errs4 = errors;
                if (!validate55(data.name, { instancePath: instancePath + "/name", parentData: data, parentDataProperty: "name", rootData })) {
                  vErrors = vErrors === null ? validate55.errors : vErrors.concat(validate55.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.slug !== void 0) {
                  const _errs5 = errors;
                  if (!validate73(data.slug, { instancePath: instancePath + "/slug", parentData: data, parentDataProperty: "slug", rootData })) {
                    vErrors = vErrors === null ? validate73.errors : vErrors.concat(validate73.errors);
                    errors = vErrors.length;
                  }
                  var valid0 = _errs5 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.groupId !== void 0) {
                    const _errs6 = errors;
                    if (!validate53(data.groupId, { instancePath: instancePath + "/groupId", parentData: data, parentDataProperty: "groupId", rootData })) {
                      vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                      errors = vErrors.length;
                    }
                    var valid0 = _errs6 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.color !== void 0) {
                      const _errs7 = errors;
                      if (!validate76(data.color, { instancePath: instancePath + "/color", parentData: data, parentDataProperty: "color", rootData })) {
                        vErrors = vErrors === null ? validate76.errors : vErrors.concat(validate76.errors);
                        errors = vErrors.length;
                      }
                      var valid0 = _errs7 === errors;
                    } else {
                      var valid0 = true;
                    }
                    if (valid0) {
                      if (data.style !== void 0) {
                        const _errs8 = errors;
                        if (!validate78(data.style, { instancePath: instancePath + "/style", parentData: data, parentDataProperty: "style", rootData })) {
                          vErrors = vErrors === null ? validate78.errors : vErrors.concat(validate78.errors);
                          errors = vErrors.length;
                        }
                        var valid0 = _errs8 === errors;
                      } else {
                        var valid0 = true;
                      }
                      if (valid0) {
                        if (data.spec !== void 0) {
                          const _errs9 = errors;
                          if (!validate234(data.spec, { instancePath: instancePath + "/spec", parentData: data, parentDataProperty: "spec", rootData })) {
                            vErrors = vErrors === null ? validate234.errors : vErrors.concat(validate234.errors);
                            errors = vErrors.length;
                          }
                          var valid0 = _errs9 === errors;
                        } else {
                          var valid0 = true;
                        }
                        if (valid0) {
                          if (data.sim !== void 0) {
                            const _errs10 = errors;
                            if (!validate236(data.sim, { instancePath: instancePath + "/sim", parentData: data, parentDataProperty: "sim", rootData })) {
                              vErrors = vErrors === null ? validate236.errors : vErrors.concat(validate236.errors);
                              errors = vErrors.length;
                            }
                            var valid0 = _errs10 === errors;
                          } else {
                            var valid0 = true;
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate227.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate227.errors = vErrors;
  return errors === 0;
}
var schema79 = { "type": "object", "additionalProperties": false, "required": ["kind", "id", "name", "slug", "spec"], "properties": { "kind": { "const": "webApp" }, "id": { "$ref": "#/$defs/Id" }, "name": { "$ref": "#/$defs/DisplayName" }, "slug": { "$ref": "#/$defs/Slug" }, "groupId": { "$ref": "#/$defs/Id" }, "color": { "$ref": "#/$defs/ColorToken" }, "style": { "$ref": "#/$defs/LabelStyle" }, "spec": { "$ref": "#/$defs/EmptySpec" }, "sim": { "$ref": "#/$defs/EmptySim" } } };
function validate247(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      for (const key0 in data) {
        validate247.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
        return false;
        break;
      }
    } else {
      validate247.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate247.errors = vErrors;
  return errors === 0;
}
function validate240(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.kind === void 0 && (missing0 = "kind") || data.id === void 0 && (missing0 = "id") || data.name === void 0 && (missing0 = "name") || data.slug === void 0 && (missing0 = "slug") || data.spec === void 0 && (missing0 = "spec")) {
        validate240.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!func1.call(schema79.properties, key0)) {
            validate240.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.kind !== void 0) {
            const _errs2 = errors;
            if ("webApp" !== data.kind) {
              validate240.errors = [{ instancePath: instancePath + "/kind", keyword: "const", params: { allowedValue: "webApp" }, message: "must be equal to constant" }];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.id !== void 0) {
              const _errs3 = errors;
              if (!validate53(data.id, { instancePath: instancePath + "/id", parentData: data, parentDataProperty: "id", rootData })) {
                vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.name !== void 0) {
                const _errs4 = errors;
                if (!validate55(data.name, { instancePath: instancePath + "/name", parentData: data, parentDataProperty: "name", rootData })) {
                  vErrors = vErrors === null ? validate55.errors : vErrors.concat(validate55.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.slug !== void 0) {
                  const _errs5 = errors;
                  if (!validate73(data.slug, { instancePath: instancePath + "/slug", parentData: data, parentDataProperty: "slug", rootData })) {
                    vErrors = vErrors === null ? validate73.errors : vErrors.concat(validate73.errors);
                    errors = vErrors.length;
                  }
                  var valid0 = _errs5 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.groupId !== void 0) {
                    const _errs6 = errors;
                    if (!validate53(data.groupId, { instancePath: instancePath + "/groupId", parentData: data, parentDataProperty: "groupId", rootData })) {
                      vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                      errors = vErrors.length;
                    }
                    var valid0 = _errs6 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.color !== void 0) {
                      const _errs7 = errors;
                      if (!validate76(data.color, { instancePath: instancePath + "/color", parentData: data, parentDataProperty: "color", rootData })) {
                        vErrors = vErrors === null ? validate76.errors : vErrors.concat(validate76.errors);
                        errors = vErrors.length;
                      }
                      var valid0 = _errs7 === errors;
                    } else {
                      var valid0 = true;
                    }
                    if (valid0) {
                      if (data.style !== void 0) {
                        const _errs8 = errors;
                        if (!validate78(data.style, { instancePath: instancePath + "/style", parentData: data, parentDataProperty: "style", rootData })) {
                          vErrors = vErrors === null ? validate78.errors : vErrors.concat(validate78.errors);
                          errors = vErrors.length;
                        }
                        var valid0 = _errs8 === errors;
                      } else {
                        var valid0 = true;
                      }
                      if (valid0) {
                        if (data.spec !== void 0) {
                          const _errs9 = errors;
                          if (!validate247(data.spec, { instancePath: instancePath + "/spec", parentData: data, parentDataProperty: "spec", rootData })) {
                            vErrors = vErrors === null ? validate247.errors : vErrors.concat(validate247.errors);
                            errors = vErrors.length;
                          }
                          var valid0 = _errs9 === errors;
                        } else {
                          var valid0 = true;
                        }
                        if (valid0) {
                          if (data.sim !== void 0) {
                            const _errs10 = errors;
                            if (!validate87(data.sim, { instancePath: instancePath + "/sim", parentData: data, parentDataProperty: "sim", rootData })) {
                              vErrors = vErrors === null ? validate87.errors : vErrors.concat(validate87.errors);
                              errors = vErrors.length;
                            }
                            var valid0 = _errs10 === errors;
                          } else {
                            var valid0 = true;
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate240.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate240.errors = vErrors;
  return errors === 0;
}
var schema81 = { "type": "object", "additionalProperties": false, "required": ["kind", "id", "name", "slug", "spec"], "properties": { "kind": { "const": "mobileApp" }, "id": { "$ref": "#/$defs/Id" }, "name": { "$ref": "#/$defs/DisplayName" }, "slug": { "$ref": "#/$defs/Slug" }, "groupId": { "$ref": "#/$defs/Id" }, "color": { "$ref": "#/$defs/ColorToken" }, "style": { "$ref": "#/$defs/LabelStyle" }, "spec": { "$ref": "#/$defs/EmptySpec" }, "sim": { "$ref": "#/$defs/EmptySim" } } };
function validate250(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.kind === void 0 && (missing0 = "kind") || data.id === void 0 && (missing0 = "id") || data.name === void 0 && (missing0 = "name") || data.slug === void 0 && (missing0 = "slug") || data.spec === void 0 && (missing0 = "spec")) {
        validate250.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!func1.call(schema81.properties, key0)) {
            validate250.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.kind !== void 0) {
            const _errs2 = errors;
            if ("mobileApp" !== data.kind) {
              validate250.errors = [{ instancePath: instancePath + "/kind", keyword: "const", params: { allowedValue: "mobileApp" }, message: "must be equal to constant" }];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.id !== void 0) {
              const _errs3 = errors;
              if (!validate53(data.id, { instancePath: instancePath + "/id", parentData: data, parentDataProperty: "id", rootData })) {
                vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.name !== void 0) {
                const _errs4 = errors;
                if (!validate55(data.name, { instancePath: instancePath + "/name", parentData: data, parentDataProperty: "name", rootData })) {
                  vErrors = vErrors === null ? validate55.errors : vErrors.concat(validate55.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.slug !== void 0) {
                  const _errs5 = errors;
                  if (!validate73(data.slug, { instancePath: instancePath + "/slug", parentData: data, parentDataProperty: "slug", rootData })) {
                    vErrors = vErrors === null ? validate73.errors : vErrors.concat(validate73.errors);
                    errors = vErrors.length;
                  }
                  var valid0 = _errs5 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.groupId !== void 0) {
                    const _errs6 = errors;
                    if (!validate53(data.groupId, { instancePath: instancePath + "/groupId", parentData: data, parentDataProperty: "groupId", rootData })) {
                      vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                      errors = vErrors.length;
                    }
                    var valid0 = _errs6 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.color !== void 0) {
                      const _errs7 = errors;
                      if (!validate76(data.color, { instancePath: instancePath + "/color", parentData: data, parentDataProperty: "color", rootData })) {
                        vErrors = vErrors === null ? validate76.errors : vErrors.concat(validate76.errors);
                        errors = vErrors.length;
                      }
                      var valid0 = _errs7 === errors;
                    } else {
                      var valid0 = true;
                    }
                    if (valid0) {
                      if (data.style !== void 0) {
                        const _errs8 = errors;
                        if (!validate78(data.style, { instancePath: instancePath + "/style", parentData: data, parentDataProperty: "style", rootData })) {
                          vErrors = vErrors === null ? validate78.errors : vErrors.concat(validate78.errors);
                          errors = vErrors.length;
                        }
                        var valid0 = _errs8 === errors;
                      } else {
                        var valid0 = true;
                      }
                      if (valid0) {
                        if (data.spec !== void 0) {
                          const _errs9 = errors;
                          if (!validate247(data.spec, { instancePath: instancePath + "/spec", parentData: data, parentDataProperty: "spec", rootData })) {
                            vErrors = vErrors === null ? validate247.errors : vErrors.concat(validate247.errors);
                            errors = vErrors.length;
                          }
                          var valid0 = _errs9 === errors;
                        } else {
                          var valid0 = true;
                        }
                        if (valid0) {
                          if (data.sim !== void 0) {
                            const _errs10 = errors;
                            if (!validate87(data.sim, { instancePath: instancePath + "/sim", parentData: data, parentDataProperty: "sim", rootData })) {
                              vErrors = vErrors === null ? validate87.errors : vErrors.concat(validate87.errors);
                              errors = vErrors.length;
                            }
                            var valid0 = _errs10 === errors;
                          } else {
                            var valid0 = true;
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate250.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate250.errors = vErrors;
  return errors === 0;
}
var schema82 = { "type": "object", "additionalProperties": false, "required": ["kind", "id", "name", "slug", "spec"], "properties": { "kind": { "const": "function" }, "id": { "$ref": "#/$defs/Id" }, "name": { "$ref": "#/$defs/DisplayName" }, "slug": { "$ref": "#/$defs/Slug" }, "groupId": { "$ref": "#/$defs/Id" }, "color": { "$ref": "#/$defs/ColorToken" }, "style": { "$ref": "#/$defs/LabelStyle" }, "spec": { "$ref": "#/$defs/EmptySpec" }, "sim": { "$ref": "#/$defs/EmptySim" } } };
function validate259(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.kind === void 0 && (missing0 = "kind") || data.id === void 0 && (missing0 = "id") || data.name === void 0 && (missing0 = "name") || data.slug === void 0 && (missing0 = "slug") || data.spec === void 0 && (missing0 = "spec")) {
        validate259.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!func1.call(schema82.properties, key0)) {
            validate259.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.kind !== void 0) {
            const _errs2 = errors;
            if ("function" !== data.kind) {
              validate259.errors = [{ instancePath: instancePath + "/kind", keyword: "const", params: { allowedValue: "function" }, message: "must be equal to constant" }];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.id !== void 0) {
              const _errs3 = errors;
              if (!validate53(data.id, { instancePath: instancePath + "/id", parentData: data, parentDataProperty: "id", rootData })) {
                vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.name !== void 0) {
                const _errs4 = errors;
                if (!validate55(data.name, { instancePath: instancePath + "/name", parentData: data, parentDataProperty: "name", rootData })) {
                  vErrors = vErrors === null ? validate55.errors : vErrors.concat(validate55.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.slug !== void 0) {
                  const _errs5 = errors;
                  if (!validate73(data.slug, { instancePath: instancePath + "/slug", parentData: data, parentDataProperty: "slug", rootData })) {
                    vErrors = vErrors === null ? validate73.errors : vErrors.concat(validate73.errors);
                    errors = vErrors.length;
                  }
                  var valid0 = _errs5 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.groupId !== void 0) {
                    const _errs6 = errors;
                    if (!validate53(data.groupId, { instancePath: instancePath + "/groupId", parentData: data, parentDataProperty: "groupId", rootData })) {
                      vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                      errors = vErrors.length;
                    }
                    var valid0 = _errs6 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.color !== void 0) {
                      const _errs7 = errors;
                      if (!validate76(data.color, { instancePath: instancePath + "/color", parentData: data, parentDataProperty: "color", rootData })) {
                        vErrors = vErrors === null ? validate76.errors : vErrors.concat(validate76.errors);
                        errors = vErrors.length;
                      }
                      var valid0 = _errs7 === errors;
                    } else {
                      var valid0 = true;
                    }
                    if (valid0) {
                      if (data.style !== void 0) {
                        const _errs8 = errors;
                        if (!validate78(data.style, { instancePath: instancePath + "/style", parentData: data, parentDataProperty: "style", rootData })) {
                          vErrors = vErrors === null ? validate78.errors : vErrors.concat(validate78.errors);
                          errors = vErrors.length;
                        }
                        var valid0 = _errs8 === errors;
                      } else {
                        var valid0 = true;
                      }
                      if (valid0) {
                        if (data.spec !== void 0) {
                          const _errs9 = errors;
                          if (!validate247(data.spec, { instancePath: instancePath + "/spec", parentData: data, parentDataProperty: "spec", rootData })) {
                            vErrors = vErrors === null ? validate247.errors : vErrors.concat(validate247.errors);
                            errors = vErrors.length;
                          }
                          var valid0 = _errs9 === errors;
                        } else {
                          var valid0 = true;
                        }
                        if (valid0) {
                          if (data.sim !== void 0) {
                            const _errs10 = errors;
                            if (!validate87(data.sim, { instancePath: instancePath + "/sim", parentData: data, parentDataProperty: "sim", rootData })) {
                              vErrors = vErrors === null ? validate87.errors : vErrors.concat(validate87.errors);
                              errors = vErrors.length;
                            }
                            var valid0 = _errs10 === errors;
                          } else {
                            var valid0 = true;
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate259.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate259.errors = vErrors;
  return errors === 0;
}
var schema83 = { "type": "object", "additionalProperties": false, "required": ["kind", "id", "name", "slug", "spec"], "properties": { "kind": { "const": "identityProvider" }, "id": { "$ref": "#/$defs/Id" }, "name": { "$ref": "#/$defs/DisplayName" }, "slug": { "$ref": "#/$defs/Slug" }, "groupId": { "$ref": "#/$defs/Id" }, "color": { "$ref": "#/$defs/ColorToken" }, "style": { "$ref": "#/$defs/LabelStyle" }, "spec": { "$ref": "#/$defs/EmptySpec" }, "sim": { "$ref": "#/$defs/EmptySim" } } };
function validate268(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.kind === void 0 && (missing0 = "kind") || data.id === void 0 && (missing0 = "id") || data.name === void 0 && (missing0 = "name") || data.slug === void 0 && (missing0 = "slug") || data.spec === void 0 && (missing0 = "spec")) {
        validate268.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!func1.call(schema83.properties, key0)) {
            validate268.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.kind !== void 0) {
            const _errs2 = errors;
            if ("identityProvider" !== data.kind) {
              validate268.errors = [{ instancePath: instancePath + "/kind", keyword: "const", params: { allowedValue: "identityProvider" }, message: "must be equal to constant" }];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.id !== void 0) {
              const _errs3 = errors;
              if (!validate53(data.id, { instancePath: instancePath + "/id", parentData: data, parentDataProperty: "id", rootData })) {
                vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.name !== void 0) {
                const _errs4 = errors;
                if (!validate55(data.name, { instancePath: instancePath + "/name", parentData: data, parentDataProperty: "name", rootData })) {
                  vErrors = vErrors === null ? validate55.errors : vErrors.concat(validate55.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.slug !== void 0) {
                  const _errs5 = errors;
                  if (!validate73(data.slug, { instancePath: instancePath + "/slug", parentData: data, parentDataProperty: "slug", rootData })) {
                    vErrors = vErrors === null ? validate73.errors : vErrors.concat(validate73.errors);
                    errors = vErrors.length;
                  }
                  var valid0 = _errs5 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.groupId !== void 0) {
                    const _errs6 = errors;
                    if (!validate53(data.groupId, { instancePath: instancePath + "/groupId", parentData: data, parentDataProperty: "groupId", rootData })) {
                      vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                      errors = vErrors.length;
                    }
                    var valid0 = _errs6 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.color !== void 0) {
                      const _errs7 = errors;
                      if (!validate76(data.color, { instancePath: instancePath + "/color", parentData: data, parentDataProperty: "color", rootData })) {
                        vErrors = vErrors === null ? validate76.errors : vErrors.concat(validate76.errors);
                        errors = vErrors.length;
                      }
                      var valid0 = _errs7 === errors;
                    } else {
                      var valid0 = true;
                    }
                    if (valid0) {
                      if (data.style !== void 0) {
                        const _errs8 = errors;
                        if (!validate78(data.style, { instancePath: instancePath + "/style", parentData: data, parentDataProperty: "style", rootData })) {
                          vErrors = vErrors === null ? validate78.errors : vErrors.concat(validate78.errors);
                          errors = vErrors.length;
                        }
                        var valid0 = _errs8 === errors;
                      } else {
                        var valid0 = true;
                      }
                      if (valid0) {
                        if (data.spec !== void 0) {
                          const _errs9 = errors;
                          if (!validate247(data.spec, { instancePath: instancePath + "/spec", parentData: data, parentDataProperty: "spec", rootData })) {
                            vErrors = vErrors === null ? validate247.errors : vErrors.concat(validate247.errors);
                            errors = vErrors.length;
                          }
                          var valid0 = _errs9 === errors;
                        } else {
                          var valid0 = true;
                        }
                        if (valid0) {
                          if (data.sim !== void 0) {
                            const _errs10 = errors;
                            if (!validate87(data.sim, { instancePath: instancePath + "/sim", parentData: data, parentDataProperty: "sim", rootData })) {
                              vErrors = vErrors === null ? validate87.errors : vErrors.concat(validate87.errors);
                              errors = vErrors.length;
                            }
                            var valid0 = _errs10 === errors;
                          } else {
                            var valid0 = true;
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate268.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate268.errors = vErrors;
  return errors === 0;
}
var schema84 = { "type": "object", "additionalProperties": false, "required": ["kind", "id", "name", "slug", "spec"], "properties": { "kind": { "const": "objectStorage" }, "id": { "$ref": "#/$defs/Id" }, "name": { "$ref": "#/$defs/DisplayName" }, "slug": { "$ref": "#/$defs/Slug" }, "groupId": { "$ref": "#/$defs/Id" }, "color": { "$ref": "#/$defs/ColorToken" }, "style": { "$ref": "#/$defs/LabelStyle" }, "spec": { "$ref": "#/$defs/EmptySpec" }, "sim": { "$ref": "#/$defs/EmptySim" } } };
function validate277(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.kind === void 0 && (missing0 = "kind") || data.id === void 0 && (missing0 = "id") || data.name === void 0 && (missing0 = "name") || data.slug === void 0 && (missing0 = "slug") || data.spec === void 0 && (missing0 = "spec")) {
        validate277.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!func1.call(schema84.properties, key0)) {
            validate277.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.kind !== void 0) {
            const _errs2 = errors;
            if ("objectStorage" !== data.kind) {
              validate277.errors = [{ instancePath: instancePath + "/kind", keyword: "const", params: { allowedValue: "objectStorage" }, message: "must be equal to constant" }];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.id !== void 0) {
              const _errs3 = errors;
              if (!validate53(data.id, { instancePath: instancePath + "/id", parentData: data, parentDataProperty: "id", rootData })) {
                vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.name !== void 0) {
                const _errs4 = errors;
                if (!validate55(data.name, { instancePath: instancePath + "/name", parentData: data, parentDataProperty: "name", rootData })) {
                  vErrors = vErrors === null ? validate55.errors : vErrors.concat(validate55.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.slug !== void 0) {
                  const _errs5 = errors;
                  if (!validate73(data.slug, { instancePath: instancePath + "/slug", parentData: data, parentDataProperty: "slug", rootData })) {
                    vErrors = vErrors === null ? validate73.errors : vErrors.concat(validate73.errors);
                    errors = vErrors.length;
                  }
                  var valid0 = _errs5 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.groupId !== void 0) {
                    const _errs6 = errors;
                    if (!validate53(data.groupId, { instancePath: instancePath + "/groupId", parentData: data, parentDataProperty: "groupId", rootData })) {
                      vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                      errors = vErrors.length;
                    }
                    var valid0 = _errs6 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.color !== void 0) {
                      const _errs7 = errors;
                      if (!validate76(data.color, { instancePath: instancePath + "/color", parentData: data, parentDataProperty: "color", rootData })) {
                        vErrors = vErrors === null ? validate76.errors : vErrors.concat(validate76.errors);
                        errors = vErrors.length;
                      }
                      var valid0 = _errs7 === errors;
                    } else {
                      var valid0 = true;
                    }
                    if (valid0) {
                      if (data.style !== void 0) {
                        const _errs8 = errors;
                        if (!validate78(data.style, { instancePath: instancePath + "/style", parentData: data, parentDataProperty: "style", rootData })) {
                          vErrors = vErrors === null ? validate78.errors : vErrors.concat(validate78.errors);
                          errors = vErrors.length;
                        }
                        var valid0 = _errs8 === errors;
                      } else {
                        var valid0 = true;
                      }
                      if (valid0) {
                        if (data.spec !== void 0) {
                          const _errs9 = errors;
                          if (!validate247(data.spec, { instancePath: instancePath + "/spec", parentData: data, parentDataProperty: "spec", rootData })) {
                            vErrors = vErrors === null ? validate247.errors : vErrors.concat(validate247.errors);
                            errors = vErrors.length;
                          }
                          var valid0 = _errs9 === errors;
                        } else {
                          var valid0 = true;
                        }
                        if (valid0) {
                          if (data.sim !== void 0) {
                            const _errs10 = errors;
                            if (!validate87(data.sim, { instancePath: instancePath + "/sim", parentData: data, parentDataProperty: "sim", rootData })) {
                              vErrors = vErrors === null ? validate87.errors : vErrors.concat(validate87.errors);
                              errors = vErrors.length;
                            }
                            var valid0 = _errs10 === errors;
                          } else {
                            var valid0 = true;
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate277.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate277.errors = vErrors;
  return errors === 0;
}
var schema85 = { "type": "object", "additionalProperties": false, "required": ["kind", "id", "name", "slug", "spec"], "properties": { "kind": { "const": "cdn" }, "id": { "$ref": "#/$defs/Id" }, "name": { "$ref": "#/$defs/DisplayName" }, "slug": { "$ref": "#/$defs/Slug" }, "groupId": { "$ref": "#/$defs/Id" }, "color": { "$ref": "#/$defs/ColorToken" }, "style": { "$ref": "#/$defs/LabelStyle" }, "spec": { "$ref": "#/$defs/EmptySpec" }, "sim": { "$ref": "#/$defs/EmptySim" } } };
function validate286(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.kind === void 0 && (missing0 = "kind") || data.id === void 0 && (missing0 = "id") || data.name === void 0 && (missing0 = "name") || data.slug === void 0 && (missing0 = "slug") || data.spec === void 0 && (missing0 = "spec")) {
        validate286.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!func1.call(schema85.properties, key0)) {
            validate286.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.kind !== void 0) {
            const _errs2 = errors;
            if ("cdn" !== data.kind) {
              validate286.errors = [{ instancePath: instancePath + "/kind", keyword: "const", params: { allowedValue: "cdn" }, message: "must be equal to constant" }];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.id !== void 0) {
              const _errs3 = errors;
              if (!validate53(data.id, { instancePath: instancePath + "/id", parentData: data, parentDataProperty: "id", rootData })) {
                vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.name !== void 0) {
                const _errs4 = errors;
                if (!validate55(data.name, { instancePath: instancePath + "/name", parentData: data, parentDataProperty: "name", rootData })) {
                  vErrors = vErrors === null ? validate55.errors : vErrors.concat(validate55.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.slug !== void 0) {
                  const _errs5 = errors;
                  if (!validate73(data.slug, { instancePath: instancePath + "/slug", parentData: data, parentDataProperty: "slug", rootData })) {
                    vErrors = vErrors === null ? validate73.errors : vErrors.concat(validate73.errors);
                    errors = vErrors.length;
                  }
                  var valid0 = _errs5 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.groupId !== void 0) {
                    const _errs6 = errors;
                    if (!validate53(data.groupId, { instancePath: instancePath + "/groupId", parentData: data, parentDataProperty: "groupId", rootData })) {
                      vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                      errors = vErrors.length;
                    }
                    var valid0 = _errs6 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.color !== void 0) {
                      const _errs7 = errors;
                      if (!validate76(data.color, { instancePath: instancePath + "/color", parentData: data, parentDataProperty: "color", rootData })) {
                        vErrors = vErrors === null ? validate76.errors : vErrors.concat(validate76.errors);
                        errors = vErrors.length;
                      }
                      var valid0 = _errs7 === errors;
                    } else {
                      var valid0 = true;
                    }
                    if (valid0) {
                      if (data.style !== void 0) {
                        const _errs8 = errors;
                        if (!validate78(data.style, { instancePath: instancePath + "/style", parentData: data, parentDataProperty: "style", rootData })) {
                          vErrors = vErrors === null ? validate78.errors : vErrors.concat(validate78.errors);
                          errors = vErrors.length;
                        }
                        var valid0 = _errs8 === errors;
                      } else {
                        var valid0 = true;
                      }
                      if (valid0) {
                        if (data.spec !== void 0) {
                          const _errs9 = errors;
                          if (!validate247(data.spec, { instancePath: instancePath + "/spec", parentData: data, parentDataProperty: "spec", rootData })) {
                            vErrors = vErrors === null ? validate247.errors : vErrors.concat(validate247.errors);
                            errors = vErrors.length;
                          }
                          var valid0 = _errs9 === errors;
                        } else {
                          var valid0 = true;
                        }
                        if (valid0) {
                          if (data.sim !== void 0) {
                            const _errs10 = errors;
                            if (!validate87(data.sim, { instancePath: instancePath + "/sim", parentData: data, parentDataProperty: "sim", rootData })) {
                              vErrors = vErrors === null ? validate87.errors : vErrors.concat(validate87.errors);
                              errors = vErrors.length;
                            }
                            var valid0 = _errs10 === errors;
                          } else {
                            var valid0 = true;
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate286.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate286.errors = vErrors;
  return errors === 0;
}
var schema86 = { "type": "object", "additionalProperties": false, "required": ["kind", "id", "name", "slug", "spec"], "properties": { "kind": { "const": "modelProvider" }, "id": { "$ref": "#/$defs/Id" }, "name": { "$ref": "#/$defs/DisplayName" }, "slug": { "$ref": "#/$defs/Slug" }, "groupId": { "$ref": "#/$defs/Id" }, "color": { "$ref": "#/$defs/ColorToken" }, "style": { "$ref": "#/$defs/LabelStyle" }, "spec": { "$ref": "#/$defs/EmptySpec" }, "sim": { "$ref": "#/$defs/EmptySim" } } };
function validate295(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.kind === void 0 && (missing0 = "kind") || data.id === void 0 && (missing0 = "id") || data.name === void 0 && (missing0 = "name") || data.slug === void 0 && (missing0 = "slug") || data.spec === void 0 && (missing0 = "spec")) {
        validate295.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!func1.call(schema86.properties, key0)) {
            validate295.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.kind !== void 0) {
            const _errs2 = errors;
            if ("modelProvider" !== data.kind) {
              validate295.errors = [{ instancePath: instancePath + "/kind", keyword: "const", params: { allowedValue: "modelProvider" }, message: "must be equal to constant" }];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.id !== void 0) {
              const _errs3 = errors;
              if (!validate53(data.id, { instancePath: instancePath + "/id", parentData: data, parentDataProperty: "id", rootData })) {
                vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.name !== void 0) {
                const _errs4 = errors;
                if (!validate55(data.name, { instancePath: instancePath + "/name", parentData: data, parentDataProperty: "name", rootData })) {
                  vErrors = vErrors === null ? validate55.errors : vErrors.concat(validate55.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.slug !== void 0) {
                  const _errs5 = errors;
                  if (!validate73(data.slug, { instancePath: instancePath + "/slug", parentData: data, parentDataProperty: "slug", rootData })) {
                    vErrors = vErrors === null ? validate73.errors : vErrors.concat(validate73.errors);
                    errors = vErrors.length;
                  }
                  var valid0 = _errs5 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.groupId !== void 0) {
                    const _errs6 = errors;
                    if (!validate53(data.groupId, { instancePath: instancePath + "/groupId", parentData: data, parentDataProperty: "groupId", rootData })) {
                      vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                      errors = vErrors.length;
                    }
                    var valid0 = _errs6 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.color !== void 0) {
                      const _errs7 = errors;
                      if (!validate76(data.color, { instancePath: instancePath + "/color", parentData: data, parentDataProperty: "color", rootData })) {
                        vErrors = vErrors === null ? validate76.errors : vErrors.concat(validate76.errors);
                        errors = vErrors.length;
                      }
                      var valid0 = _errs7 === errors;
                    } else {
                      var valid0 = true;
                    }
                    if (valid0) {
                      if (data.style !== void 0) {
                        const _errs8 = errors;
                        if (!validate78(data.style, { instancePath: instancePath + "/style", parentData: data, parentDataProperty: "style", rootData })) {
                          vErrors = vErrors === null ? validate78.errors : vErrors.concat(validate78.errors);
                          errors = vErrors.length;
                        }
                        var valid0 = _errs8 === errors;
                      } else {
                        var valid0 = true;
                      }
                      if (valid0) {
                        if (data.spec !== void 0) {
                          const _errs9 = errors;
                          if (!validate247(data.spec, { instancePath: instancePath + "/spec", parentData: data, parentDataProperty: "spec", rootData })) {
                            vErrors = vErrors === null ? validate247.errors : vErrors.concat(validate247.errors);
                            errors = vErrors.length;
                          }
                          var valid0 = _errs9 === errors;
                        } else {
                          var valid0 = true;
                        }
                        if (valid0) {
                          if (data.sim !== void 0) {
                            const _errs10 = errors;
                            if (!validate87(data.sim, { instancePath: instancePath + "/sim", parentData: data, parentDataProperty: "sim", rootData })) {
                              vErrors = vErrors === null ? validate87.errors : vErrors.concat(validate87.errors);
                              errors = vErrors.length;
                            }
                            var valid0 = _errs10 === errors;
                          } else {
                            var valid0 = true;
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate295.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate295.errors = vErrors;
  return errors === 0;
}
var schema87 = { "type": "object", "additionalProperties": false, "required": ["kind", "id", "name", "slug", "spec"], "properties": { "kind": { "const": "modelGateway" }, "id": { "$ref": "#/$defs/Id" }, "name": { "$ref": "#/$defs/DisplayName" }, "slug": { "$ref": "#/$defs/Slug" }, "groupId": { "$ref": "#/$defs/Id" }, "color": { "$ref": "#/$defs/ColorToken" }, "style": { "$ref": "#/$defs/LabelStyle" }, "spec": { "$ref": "#/$defs/EmptySpec" }, "sim": { "$ref": "#/$defs/EmptySim" } } };
function validate304(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.kind === void 0 && (missing0 = "kind") || data.id === void 0 && (missing0 = "id") || data.name === void 0 && (missing0 = "name") || data.slug === void 0 && (missing0 = "slug") || data.spec === void 0 && (missing0 = "spec")) {
        validate304.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!func1.call(schema87.properties, key0)) {
            validate304.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.kind !== void 0) {
            const _errs2 = errors;
            if ("modelGateway" !== data.kind) {
              validate304.errors = [{ instancePath: instancePath + "/kind", keyword: "const", params: { allowedValue: "modelGateway" }, message: "must be equal to constant" }];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.id !== void 0) {
              const _errs3 = errors;
              if (!validate53(data.id, { instancePath: instancePath + "/id", parentData: data, parentDataProperty: "id", rootData })) {
                vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.name !== void 0) {
                const _errs4 = errors;
                if (!validate55(data.name, { instancePath: instancePath + "/name", parentData: data, parentDataProperty: "name", rootData })) {
                  vErrors = vErrors === null ? validate55.errors : vErrors.concat(validate55.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.slug !== void 0) {
                  const _errs5 = errors;
                  if (!validate73(data.slug, { instancePath: instancePath + "/slug", parentData: data, parentDataProperty: "slug", rootData })) {
                    vErrors = vErrors === null ? validate73.errors : vErrors.concat(validate73.errors);
                    errors = vErrors.length;
                  }
                  var valid0 = _errs5 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.groupId !== void 0) {
                    const _errs6 = errors;
                    if (!validate53(data.groupId, { instancePath: instancePath + "/groupId", parentData: data, parentDataProperty: "groupId", rootData })) {
                      vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                      errors = vErrors.length;
                    }
                    var valid0 = _errs6 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.color !== void 0) {
                      const _errs7 = errors;
                      if (!validate76(data.color, { instancePath: instancePath + "/color", parentData: data, parentDataProperty: "color", rootData })) {
                        vErrors = vErrors === null ? validate76.errors : vErrors.concat(validate76.errors);
                        errors = vErrors.length;
                      }
                      var valid0 = _errs7 === errors;
                    } else {
                      var valid0 = true;
                    }
                    if (valid0) {
                      if (data.style !== void 0) {
                        const _errs8 = errors;
                        if (!validate78(data.style, { instancePath: instancePath + "/style", parentData: data, parentDataProperty: "style", rootData })) {
                          vErrors = vErrors === null ? validate78.errors : vErrors.concat(validate78.errors);
                          errors = vErrors.length;
                        }
                        var valid0 = _errs8 === errors;
                      } else {
                        var valid0 = true;
                      }
                      if (valid0) {
                        if (data.spec !== void 0) {
                          const _errs9 = errors;
                          if (!validate247(data.spec, { instancePath: instancePath + "/spec", parentData: data, parentDataProperty: "spec", rootData })) {
                            vErrors = vErrors === null ? validate247.errors : vErrors.concat(validate247.errors);
                            errors = vErrors.length;
                          }
                          var valid0 = _errs9 === errors;
                        } else {
                          var valid0 = true;
                        }
                        if (valid0) {
                          if (data.sim !== void 0) {
                            const _errs10 = errors;
                            if (!validate87(data.sim, { instancePath: instancePath + "/sim", parentData: data, parentDataProperty: "sim", rootData })) {
                              vErrors = vErrors === null ? validate87.errors : vErrors.concat(validate87.errors);
                              errors = vErrors.length;
                            }
                            var valid0 = _errs10 === errors;
                          } else {
                            var valid0 = true;
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate304.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate304.errors = vErrors;
  return errors === 0;
}
var schema88 = { "type": "object", "additionalProperties": false, "required": ["kind", "id", "name", "slug", "spec"], "properties": { "kind": { "const": "vectorIndex" }, "id": { "$ref": "#/$defs/Id" }, "name": { "$ref": "#/$defs/DisplayName" }, "slug": { "$ref": "#/$defs/Slug" }, "groupId": { "$ref": "#/$defs/Id" }, "color": { "$ref": "#/$defs/ColorToken" }, "style": { "$ref": "#/$defs/LabelStyle" }, "spec": { "$ref": "#/$defs/EmptySpec" }, "sim": { "$ref": "#/$defs/EmptySim" } } };
function validate313(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.kind === void 0 && (missing0 = "kind") || data.id === void 0 && (missing0 = "id") || data.name === void 0 && (missing0 = "name") || data.slug === void 0 && (missing0 = "slug") || data.spec === void 0 && (missing0 = "spec")) {
        validate313.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!func1.call(schema88.properties, key0)) {
            validate313.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.kind !== void 0) {
            const _errs2 = errors;
            if ("vectorIndex" !== data.kind) {
              validate313.errors = [{ instancePath: instancePath + "/kind", keyword: "const", params: { allowedValue: "vectorIndex" }, message: "must be equal to constant" }];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.id !== void 0) {
              const _errs3 = errors;
              if (!validate53(data.id, { instancePath: instancePath + "/id", parentData: data, parentDataProperty: "id", rootData })) {
                vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.name !== void 0) {
                const _errs4 = errors;
                if (!validate55(data.name, { instancePath: instancePath + "/name", parentData: data, parentDataProperty: "name", rootData })) {
                  vErrors = vErrors === null ? validate55.errors : vErrors.concat(validate55.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.slug !== void 0) {
                  const _errs5 = errors;
                  if (!validate73(data.slug, { instancePath: instancePath + "/slug", parentData: data, parentDataProperty: "slug", rootData })) {
                    vErrors = vErrors === null ? validate73.errors : vErrors.concat(validate73.errors);
                    errors = vErrors.length;
                  }
                  var valid0 = _errs5 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.groupId !== void 0) {
                    const _errs6 = errors;
                    if (!validate53(data.groupId, { instancePath: instancePath + "/groupId", parentData: data, parentDataProperty: "groupId", rootData })) {
                      vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                      errors = vErrors.length;
                    }
                    var valid0 = _errs6 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.color !== void 0) {
                      const _errs7 = errors;
                      if (!validate76(data.color, { instancePath: instancePath + "/color", parentData: data, parentDataProperty: "color", rootData })) {
                        vErrors = vErrors === null ? validate76.errors : vErrors.concat(validate76.errors);
                        errors = vErrors.length;
                      }
                      var valid0 = _errs7 === errors;
                    } else {
                      var valid0 = true;
                    }
                    if (valid0) {
                      if (data.style !== void 0) {
                        const _errs8 = errors;
                        if (!validate78(data.style, { instancePath: instancePath + "/style", parentData: data, parentDataProperty: "style", rootData })) {
                          vErrors = vErrors === null ? validate78.errors : vErrors.concat(validate78.errors);
                          errors = vErrors.length;
                        }
                        var valid0 = _errs8 === errors;
                      } else {
                        var valid0 = true;
                      }
                      if (valid0) {
                        if (data.spec !== void 0) {
                          const _errs9 = errors;
                          if (!validate247(data.spec, { instancePath: instancePath + "/spec", parentData: data, parentDataProperty: "spec", rootData })) {
                            vErrors = vErrors === null ? validate247.errors : vErrors.concat(validate247.errors);
                            errors = vErrors.length;
                          }
                          var valid0 = _errs9 === errors;
                        } else {
                          var valid0 = true;
                        }
                        if (valid0) {
                          if (data.sim !== void 0) {
                            const _errs10 = errors;
                            if (!validate87(data.sim, { instancePath: instancePath + "/sim", parentData: data, parentDataProperty: "sim", rootData })) {
                              vErrors = vErrors === null ? validate87.errors : vErrors.concat(validate87.errors);
                              errors = vErrors.length;
                            }
                            var valid0 = _errs10 === errors;
                          } else {
                            var valid0 = true;
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate313.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate313.errors = vErrors;
  return errors === 0;
}
var schema89 = { "type": "object", "additionalProperties": false, "required": ["kind", "id", "name", "slug", "spec"], "properties": { "kind": { "const": "agent" }, "id": { "$ref": "#/$defs/Id" }, "name": { "$ref": "#/$defs/DisplayName" }, "slug": { "$ref": "#/$defs/Slug" }, "groupId": { "$ref": "#/$defs/Id" }, "color": { "$ref": "#/$defs/ColorToken" }, "style": { "$ref": "#/$defs/LabelStyle" }, "spec": { "$ref": "#/$defs/EmptySpec" }, "sim": { "$ref": "#/$defs/EmptySim" } } };
function validate322(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.kind === void 0 && (missing0 = "kind") || data.id === void 0 && (missing0 = "id") || data.name === void 0 && (missing0 = "name") || data.slug === void 0 && (missing0 = "slug") || data.spec === void 0 && (missing0 = "spec")) {
        validate322.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!func1.call(schema89.properties, key0)) {
            validate322.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.kind !== void 0) {
            const _errs2 = errors;
            if ("agent" !== data.kind) {
              validate322.errors = [{ instancePath: instancePath + "/kind", keyword: "const", params: { allowedValue: "agent" }, message: "must be equal to constant" }];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.id !== void 0) {
              const _errs3 = errors;
              if (!validate53(data.id, { instancePath: instancePath + "/id", parentData: data, parentDataProperty: "id", rootData })) {
                vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.name !== void 0) {
                const _errs4 = errors;
                if (!validate55(data.name, { instancePath: instancePath + "/name", parentData: data, parentDataProperty: "name", rootData })) {
                  vErrors = vErrors === null ? validate55.errors : vErrors.concat(validate55.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.slug !== void 0) {
                  const _errs5 = errors;
                  if (!validate73(data.slug, { instancePath: instancePath + "/slug", parentData: data, parentDataProperty: "slug", rootData })) {
                    vErrors = vErrors === null ? validate73.errors : vErrors.concat(validate73.errors);
                    errors = vErrors.length;
                  }
                  var valid0 = _errs5 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.groupId !== void 0) {
                    const _errs6 = errors;
                    if (!validate53(data.groupId, { instancePath: instancePath + "/groupId", parentData: data, parentDataProperty: "groupId", rootData })) {
                      vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                      errors = vErrors.length;
                    }
                    var valid0 = _errs6 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.color !== void 0) {
                      const _errs7 = errors;
                      if (!validate76(data.color, { instancePath: instancePath + "/color", parentData: data, parentDataProperty: "color", rootData })) {
                        vErrors = vErrors === null ? validate76.errors : vErrors.concat(validate76.errors);
                        errors = vErrors.length;
                      }
                      var valid0 = _errs7 === errors;
                    } else {
                      var valid0 = true;
                    }
                    if (valid0) {
                      if (data.style !== void 0) {
                        const _errs8 = errors;
                        if (!validate78(data.style, { instancePath: instancePath + "/style", parentData: data, parentDataProperty: "style", rootData })) {
                          vErrors = vErrors === null ? validate78.errors : vErrors.concat(validate78.errors);
                          errors = vErrors.length;
                        }
                        var valid0 = _errs8 === errors;
                      } else {
                        var valid0 = true;
                      }
                      if (valid0) {
                        if (data.spec !== void 0) {
                          const _errs9 = errors;
                          if (!validate247(data.spec, { instancePath: instancePath + "/spec", parentData: data, parentDataProperty: "spec", rootData })) {
                            vErrors = vErrors === null ? validate247.errors : vErrors.concat(validate247.errors);
                            errors = vErrors.length;
                          }
                          var valid0 = _errs9 === errors;
                        } else {
                          var valid0 = true;
                        }
                        if (valid0) {
                          if (data.sim !== void 0) {
                            const _errs10 = errors;
                            if (!validate87(data.sim, { instancePath: instancePath + "/sim", parentData: data, parentDataProperty: "sim", rootData })) {
                              vErrors = vErrors === null ? validate87.errors : vErrors.concat(validate87.errors);
                              errors = vErrors.length;
                            }
                            var valid0 = _errs10 === errors;
                          } else {
                            var valid0 = true;
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate322.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate322.errors = vErrors;
  return errors === 0;
}
var schema90 = { "type": "object", "additionalProperties": false, "required": ["kind", "id", "name", "slug", "spec"], "properties": { "kind": { "const": "toolServer" }, "id": { "$ref": "#/$defs/Id" }, "name": { "$ref": "#/$defs/DisplayName" }, "slug": { "$ref": "#/$defs/Slug" }, "groupId": { "$ref": "#/$defs/Id" }, "color": { "$ref": "#/$defs/ColorToken" }, "style": { "$ref": "#/$defs/LabelStyle" }, "spec": { "$ref": "#/$defs/EmptySpec" }, "sim": { "$ref": "#/$defs/EmptySim" } } };
function validate331(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.kind === void 0 && (missing0 = "kind") || data.id === void 0 && (missing0 = "id") || data.name === void 0 && (missing0 = "name") || data.slug === void 0 && (missing0 = "slug") || data.spec === void 0 && (missing0 = "spec")) {
        validate331.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!func1.call(schema90.properties, key0)) {
            validate331.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.kind !== void 0) {
            const _errs2 = errors;
            if ("toolServer" !== data.kind) {
              validate331.errors = [{ instancePath: instancePath + "/kind", keyword: "const", params: { allowedValue: "toolServer" }, message: "must be equal to constant" }];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.id !== void 0) {
              const _errs3 = errors;
              if (!validate53(data.id, { instancePath: instancePath + "/id", parentData: data, parentDataProperty: "id", rootData })) {
                vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.name !== void 0) {
                const _errs4 = errors;
                if (!validate55(data.name, { instancePath: instancePath + "/name", parentData: data, parentDataProperty: "name", rootData })) {
                  vErrors = vErrors === null ? validate55.errors : vErrors.concat(validate55.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.slug !== void 0) {
                  const _errs5 = errors;
                  if (!validate73(data.slug, { instancePath: instancePath + "/slug", parentData: data, parentDataProperty: "slug", rootData })) {
                    vErrors = vErrors === null ? validate73.errors : vErrors.concat(validate73.errors);
                    errors = vErrors.length;
                  }
                  var valid0 = _errs5 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.groupId !== void 0) {
                    const _errs6 = errors;
                    if (!validate53(data.groupId, { instancePath: instancePath + "/groupId", parentData: data, parentDataProperty: "groupId", rootData })) {
                      vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                      errors = vErrors.length;
                    }
                    var valid0 = _errs6 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.color !== void 0) {
                      const _errs7 = errors;
                      if (!validate76(data.color, { instancePath: instancePath + "/color", parentData: data, parentDataProperty: "color", rootData })) {
                        vErrors = vErrors === null ? validate76.errors : vErrors.concat(validate76.errors);
                        errors = vErrors.length;
                      }
                      var valid0 = _errs7 === errors;
                    } else {
                      var valid0 = true;
                    }
                    if (valid0) {
                      if (data.style !== void 0) {
                        const _errs8 = errors;
                        if (!validate78(data.style, { instancePath: instancePath + "/style", parentData: data, parentDataProperty: "style", rootData })) {
                          vErrors = vErrors === null ? validate78.errors : vErrors.concat(validate78.errors);
                          errors = vErrors.length;
                        }
                        var valid0 = _errs8 === errors;
                      } else {
                        var valid0 = true;
                      }
                      if (valid0) {
                        if (data.spec !== void 0) {
                          const _errs9 = errors;
                          if (!validate247(data.spec, { instancePath: instancePath + "/spec", parentData: data, parentDataProperty: "spec", rootData })) {
                            vErrors = vErrors === null ? validate247.errors : vErrors.concat(validate247.errors);
                            errors = vErrors.length;
                          }
                          var valid0 = _errs9 === errors;
                        } else {
                          var valid0 = true;
                        }
                        if (valid0) {
                          if (data.sim !== void 0) {
                            const _errs10 = errors;
                            if (!validate87(data.sim, { instancePath: instancePath + "/sim", parentData: data, parentDataProperty: "sim", rootData })) {
                              vErrors = vErrors === null ? validate87.errors : vErrors.concat(validate87.errors);
                              errors = vErrors.length;
                            }
                            var valid0 = _errs10 === errors;
                          } else {
                            var valid0 = true;
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate331.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate331.errors = vErrors;
  return errors === 0;
}
var schema91 = { "type": "object", "additionalProperties": false, "required": ["kind", "id", "name", "slug", "spec"], "properties": { "kind": { "const": "custom" }, "id": { "$ref": "#/$defs/Id" }, "name": { "$ref": "#/$defs/DisplayName" }, "slug": { "$ref": "#/$defs/Slug" }, "groupId": { "$ref": "#/$defs/Id" }, "color": { "$ref": "#/$defs/ColorToken" }, "style": { "$ref": "#/$defs/LabelStyle" }, "spec": { "$ref": "#/$defs/CustomSpec" }, "sim": { "$ref": "#/$defs/EmptySim" } } };
var schema93 = { "type": "string", "enum": ["box", "cpu", "database", "file", "globe", "lock", "search", "user", "bell", "chart"] };
function validate349(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (typeof data !== "string") {
    validate349.errors = [{ instancePath, keyword: "type", params: { type: "string" }, message: "must be string" }];
    return false;
  }
  if (!(data === "box" || data === "cpu" || data === "database" || data === "file" || data === "globe" || data === "lock" || data === "search" || data === "user" || data === "bell" || data === "chart")) {
    validate349.errors = [{ instancePath, keyword: "enum", params: { allowedValues: schema93.enum }, message: "must be equal to one of the allowed values" }];
    return false;
  }
  validate349.errors = vErrors;
  return errors === 0;
}
function validate347(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.icon === void 0 && (missing0 = "icon")) {
        validate347.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "label" || key0 === "icon")) {
            validate347.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.label !== void 0) {
            const _errs2 = errors;
            if (!validate55(data.label, { instancePath: instancePath + "/label", parentData: data, parentDataProperty: "label", rootData })) {
              vErrors = vErrors === null ? validate55.errors : vErrors.concat(validate55.errors);
              errors = vErrors.length;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.icon !== void 0) {
              const _errs3 = errors;
              if (!validate349(data.icon, { instancePath: instancePath + "/icon", parentData: data, parentDataProperty: "icon", rootData })) {
                vErrors = vErrors === null ? validate349.errors : vErrors.concat(validate349.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
          }
        }
      }
    } else {
      validate347.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate347.errors = vErrors;
  return errors === 0;
}
function validate340(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.kind === void 0 && (missing0 = "kind") || data.id === void 0 && (missing0 = "id") || data.name === void 0 && (missing0 = "name") || data.slug === void 0 && (missing0 = "slug") || data.spec === void 0 && (missing0 = "spec")) {
        validate340.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!func1.call(schema91.properties, key0)) {
            validate340.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.kind !== void 0) {
            const _errs2 = errors;
            if ("custom" !== data.kind) {
              validate340.errors = [{ instancePath: instancePath + "/kind", keyword: "const", params: { allowedValue: "custom" }, message: "must be equal to constant" }];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.id !== void 0) {
              const _errs3 = errors;
              if (!validate53(data.id, { instancePath: instancePath + "/id", parentData: data, parentDataProperty: "id", rootData })) {
                vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.name !== void 0) {
                const _errs4 = errors;
                if (!validate55(data.name, { instancePath: instancePath + "/name", parentData: data, parentDataProperty: "name", rootData })) {
                  vErrors = vErrors === null ? validate55.errors : vErrors.concat(validate55.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.slug !== void 0) {
                  const _errs5 = errors;
                  if (!validate73(data.slug, { instancePath: instancePath + "/slug", parentData: data, parentDataProperty: "slug", rootData })) {
                    vErrors = vErrors === null ? validate73.errors : vErrors.concat(validate73.errors);
                    errors = vErrors.length;
                  }
                  var valid0 = _errs5 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.groupId !== void 0) {
                    const _errs6 = errors;
                    if (!validate53(data.groupId, { instancePath: instancePath + "/groupId", parentData: data, parentDataProperty: "groupId", rootData })) {
                      vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                      errors = vErrors.length;
                    }
                    var valid0 = _errs6 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.color !== void 0) {
                      const _errs7 = errors;
                      if (!validate76(data.color, { instancePath: instancePath + "/color", parentData: data, parentDataProperty: "color", rootData })) {
                        vErrors = vErrors === null ? validate76.errors : vErrors.concat(validate76.errors);
                        errors = vErrors.length;
                      }
                      var valid0 = _errs7 === errors;
                    } else {
                      var valid0 = true;
                    }
                    if (valid0) {
                      if (data.style !== void 0) {
                        const _errs8 = errors;
                        if (!validate78(data.style, { instancePath: instancePath + "/style", parentData: data, parentDataProperty: "style", rootData })) {
                          vErrors = vErrors === null ? validate78.errors : vErrors.concat(validate78.errors);
                          errors = vErrors.length;
                        }
                        var valid0 = _errs8 === errors;
                      } else {
                        var valid0 = true;
                      }
                      if (valid0) {
                        if (data.spec !== void 0) {
                          const _errs9 = errors;
                          if (!validate347(data.spec, { instancePath: instancePath + "/spec", parentData: data, parentDataProperty: "spec", rootData })) {
                            vErrors = vErrors === null ? validate347.errors : vErrors.concat(validate347.errors);
                            errors = vErrors.length;
                          }
                          var valid0 = _errs9 === errors;
                        } else {
                          var valid0 = true;
                        }
                        if (valid0) {
                          if (data.sim !== void 0) {
                            const _errs10 = errors;
                            if (!validate87(data.sim, { instancePath: instancePath + "/sim", parentData: data, parentDataProperty: "sim", rootData })) {
                              vErrors = vErrors === null ? validate87.errors : vErrors.concat(validate87.errors);
                              errors = vErrors.length;
                            }
                            var valid0 = _errs10 === errors;
                          } else {
                            var valid0 = true;
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate340.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate340.errors = vErrors;
  return errors === 0;
}
function validate69(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      const tag0 = data.kind;
      if (typeof tag0 == "string") {
        if (tag0 === "trafficSource") {
          if (!validate70(data, { instancePath, parentData, parentDataProperty, rootData })) {
            vErrors = vErrors === null ? validate70.errors : vErrors.concat(validate70.errors);
            errors = vErrors.length;
          }
        } else if (tag0 === "gateway") {
          if (!validate89(data, { instancePath, parentData, parentDataProperty, rootData })) {
            vErrors = vErrors === null ? validate89.errors : vErrors.concat(validate89.errors);
            errors = vErrors.length;
          }
        } else if (tag0 === "service") {
          if (!validate116(data, { instancePath, parentData, parentDataProperty, rootData })) {
            vErrors = vErrors === null ? validate116.errors : vErrors.concat(validate116.errors);
            errors = vErrors.length;
          }
        } else if (tag0 === "worker") {
          if (!validate174(data, { instancePath, parentData, parentDataProperty, rootData })) {
            vErrors = vErrors === null ? validate174.errors : vErrors.concat(validate174.errors);
            errors = vErrors.length;
          }
        } else if (tag0 === "broker") {
          if (!validate186(data, { instancePath, parentData, parentDataProperty, rootData })) {
            vErrors = vErrors === null ? validate186.errors : vErrors.concat(validate186.errors);
            errors = vErrors.length;
          }
        } else if (tag0 === "database") {
          if (!validate201(data, { instancePath, parentData, parentDataProperty, rootData })) {
            vErrors = vErrors === null ? validate201.errors : vErrors.concat(validate201.errors);
            errors = vErrors.length;
          }
        } else if (tag0 === "cache") {
          if (!validate214(data, { instancePath, parentData, parentDataProperty, rootData })) {
            vErrors = vErrors === null ? validate214.errors : vErrors.concat(validate214.errors);
            errors = vErrors.length;
          }
        } else if (tag0 === "external") {
          if (!validate227(data, { instancePath, parentData, parentDataProperty, rootData })) {
            vErrors = vErrors === null ? validate227.errors : vErrors.concat(validate227.errors);
            errors = vErrors.length;
          }
        } else if (tag0 === "webApp") {
          if (!validate240(data, { instancePath, parentData, parentDataProperty, rootData })) {
            vErrors = vErrors === null ? validate240.errors : vErrors.concat(validate240.errors);
            errors = vErrors.length;
          }
        } else if (tag0 === "mobileApp") {
          if (!validate250(data, { instancePath, parentData, parentDataProperty, rootData })) {
            vErrors = vErrors === null ? validate250.errors : vErrors.concat(validate250.errors);
            errors = vErrors.length;
          }
        } else if (tag0 === "function") {
          if (!validate259(data, { instancePath, parentData, parentDataProperty, rootData })) {
            vErrors = vErrors === null ? validate259.errors : vErrors.concat(validate259.errors);
            errors = vErrors.length;
          }
        } else if (tag0 === "identityProvider") {
          if (!validate268(data, { instancePath, parentData, parentDataProperty, rootData })) {
            vErrors = vErrors === null ? validate268.errors : vErrors.concat(validate268.errors);
            errors = vErrors.length;
          }
        } else if (tag0 === "objectStorage") {
          if (!validate277(data, { instancePath, parentData, parentDataProperty, rootData })) {
            vErrors = vErrors === null ? validate277.errors : vErrors.concat(validate277.errors);
            errors = vErrors.length;
          }
        } else if (tag0 === "cdn") {
          if (!validate286(data, { instancePath, parentData, parentDataProperty, rootData })) {
            vErrors = vErrors === null ? validate286.errors : vErrors.concat(validate286.errors);
            errors = vErrors.length;
          }
        } else if (tag0 === "modelProvider") {
          if (!validate295(data, { instancePath, parentData, parentDataProperty, rootData })) {
            vErrors = vErrors === null ? validate295.errors : vErrors.concat(validate295.errors);
            errors = vErrors.length;
          }
        } else if (tag0 === "modelGateway") {
          if (!validate304(data, { instancePath, parentData, parentDataProperty, rootData })) {
            vErrors = vErrors === null ? validate304.errors : vErrors.concat(validate304.errors);
            errors = vErrors.length;
          }
        } else if (tag0 === "vectorIndex") {
          if (!validate313(data, { instancePath, parentData, parentDataProperty, rootData })) {
            vErrors = vErrors === null ? validate313.errors : vErrors.concat(validate313.errors);
            errors = vErrors.length;
          }
        } else if (tag0 === "agent") {
          if (!validate322(data, { instancePath, parentData, parentDataProperty, rootData })) {
            vErrors = vErrors === null ? validate322.errors : vErrors.concat(validate322.errors);
            errors = vErrors.length;
          }
        } else if (tag0 === "toolServer") {
          if (!validate331(data, { instancePath, parentData, parentDataProperty, rootData })) {
            vErrors = vErrors === null ? validate331.errors : vErrors.concat(validate331.errors);
            errors = vErrors.length;
          }
        } else if (tag0 === "custom") {
          if (!validate340(data, { instancePath, parentData, parentDataProperty, rootData })) {
            vErrors = vErrors === null ? validate340.errors : vErrors.concat(validate340.errors);
            errors = vErrors.length;
          }
        } else {
          validate69.errors = [{ instancePath, keyword: "discriminator", params: { error: "mapping", tag: "kind", tagValue: tag0 }, message: 'value of tag "kind" must be in oneOf' }];
          return false;
        }
      } else {
        validate69.errors = [{ instancePath, keyword: "discriminator", params: { error: "tag", tag: "kind", tagValue: tag0 }, message: 'tag "kind" must be string' }];
        return false;
      }
    } else {
      validate69.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate69.errors = vErrors;
  return errors === 0;
}
function validate377(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.nodeId === void 0 && (missing0 = "nodeId")) {
        validate377.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "nodeId")) {
            validate377.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.nodeId !== void 0) {
            if (!validate53(data.nodeId, { instancePath: instancePath + "/nodeId", parentData: data, parentDataProperty: "nodeId", rootData })) {
              vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
              errors = vErrors.length;
            }
          }
        }
      }
    } else {
      validate377.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate377.errors = vErrors;
  return errors === 0;
}
function validate381(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      const _errs1 = errors;
      for (const key0 in data) {
        if (!(key0 === "timeoutMs")) {
          validate381.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
          return false;
          break;
        }
      }
      if (_errs1 === errors) {
        if (data.timeoutMs !== void 0) {
          let data0 = data.timeoutMs;
          const _errs2 = errors;
          if (!(typeof data0 == "number" && (!(data0 % 1) && !isNaN(data0)) && isFinite(data0))) {
            validate381.errors = [{ instancePath: instancePath + "/timeoutMs", keyword: "type", params: { type: "integer" }, message: "must be integer" }];
            return false;
          }
          if (errors === _errs2) {
            if (typeof data0 == "number" && isFinite(data0)) {
              if (data0 > 6e5 || isNaN(data0)) {
                validate381.errors = [{ instancePath: instancePath + "/timeoutMs", keyword: "maximum", params: { comparison: "<=", limit: 6e5 }, message: "must be <= 600000" }];
                return false;
              } else {
                if (data0 < 1 || isNaN(data0)) {
                  validate381.errors = [{ instancePath: instancePath + "/timeoutMs", keyword: "minimum", params: { comparison: ">=", limit: 1 }, message: "must be >= 1" }];
                  return false;
                }
              }
            }
          }
        }
      }
    } else {
      validate381.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate381.errors = vErrors;
  return errors === 0;
}
function validate383(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      const _errs1 = errors;
      for (const key0 in data) {
        if (!(key0 === "networkLatency" || key0 === "dropProbability")) {
          validate383.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
          return false;
          break;
        }
      }
      if (_errs1 === errors) {
        if (data.networkLatency !== void 0) {
          const _errs2 = errors;
          if (!validate101(data.networkLatency, { instancePath: instancePath + "/networkLatency", parentData: data, parentDataProperty: "networkLatency", rootData })) {
            vErrors = vErrors === null ? validate101.errors : vErrors.concat(validate101.errors);
            errors = vErrors.length;
          }
          var valid0 = _errs2 === errors;
        } else {
          var valid0 = true;
        }
        if (valid0) {
          if (data.dropProbability !== void 0) {
            const _errs3 = errors;
            if (!validate165(data.dropProbability, { instancePath: instancePath + "/dropProbability", parentData: data, parentDataProperty: "dropProbability", rootData })) {
              vErrors = vErrors === null ? validate165.errors : vErrors.concat(validate165.errors);
              errors = vErrors.length;
            }
            var valid0 = _errs3 === errors;
          } else {
            var valid0 = true;
          }
        }
      }
    } else {
      validate383.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate383.errors = vErrors;
  return errors === 0;
}
function validate375(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.kind === void 0 && (missing0 = "kind") || data.id === void 0 && (missing0 = "id") || data.source === void 0 && (missing0 = "source") || data.target === void 0 && (missing0 = "target") || data.spec === void 0 && (missing0 = "spec")) {
        validate375.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "kind" || key0 === "id" || key0 === "source" || key0 === "target" || key0 === "spec" || key0 === "sim")) {
            validate375.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.kind !== void 0) {
            const _errs2 = errors;
            if ("http" !== data.kind) {
              validate375.errors = [{ instancePath: instancePath + "/kind", keyword: "const", params: { allowedValue: "http" }, message: "must be equal to constant" }];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.id !== void 0) {
              const _errs3 = errors;
              if (!validate53(data.id, { instancePath: instancePath + "/id", parentData: data, parentDataProperty: "id", rootData })) {
                vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.source !== void 0) {
                const _errs4 = errors;
                if (!validate377(data.source, { instancePath: instancePath + "/source", parentData: data, parentDataProperty: "source", rootData })) {
                  vErrors = vErrors === null ? validate377.errors : vErrors.concat(validate377.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.target !== void 0) {
                  const _errs5 = errors;
                  if (!validate377(data.target, { instancePath: instancePath + "/target", parentData: data, parentDataProperty: "target", rootData })) {
                    vErrors = vErrors === null ? validate377.errors : vErrors.concat(validate377.errors);
                    errors = vErrors.length;
                  }
                  var valid0 = _errs5 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.spec !== void 0) {
                    const _errs6 = errors;
                    if (!validate381(data.spec, { instancePath: instancePath + "/spec", parentData: data, parentDataProperty: "spec", rootData })) {
                      vErrors = vErrors === null ? validate381.errors : vErrors.concat(validate381.errors);
                      errors = vErrors.length;
                    }
                    var valid0 = _errs6 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.sim !== void 0) {
                      const _errs7 = errors;
                      if (!validate383(data.sim, { instancePath: instancePath + "/sim", parentData: data, parentDataProperty: "sim", rootData })) {
                        vErrors = vErrors === null ? validate383.errors : vErrors.concat(validate383.errors);
                        errors = vErrors.length;
                      }
                      var valid0 = _errs7 === errors;
                    } else {
                      var valid0 = true;
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate375.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate375.errors = vErrors;
  return errors === 0;
}
function validate390(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.nodeId === void 0 && (missing0 = "nodeId") || data.channelId === void 0 && (missing0 = "channelId")) {
        validate390.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "nodeId" || key0 === "channelId")) {
            validate390.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.nodeId !== void 0) {
            const _errs2 = errors;
            if (!validate53(data.nodeId, { instancePath: instancePath + "/nodeId", parentData: data, parentDataProperty: "nodeId", rootData })) {
              vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
              errors = vErrors.length;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.channelId !== void 0) {
              const _errs3 = errors;
              if (!validate53(data.channelId, { instancePath: instancePath + "/channelId", parentData: data, parentDataProperty: "channelId", rootData })) {
                vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
          }
        }
      }
    } else {
      validate390.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate390.errors = vErrors;
  return errors === 0;
}
function validate387(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.kind === void 0 && (missing0 = "kind") || data.id === void 0 && (missing0 = "id") || data.source === void 0 && (missing0 = "source") || data.target === void 0 && (missing0 = "target") || data.spec === void 0 && (missing0 = "spec")) {
        validate387.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "kind" || key0 === "id" || key0 === "source" || key0 === "target" || key0 === "spec" || key0 === "sim")) {
            validate387.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.kind !== void 0) {
            const _errs2 = errors;
            if ("publish" !== data.kind) {
              validate387.errors = [{ instancePath: instancePath + "/kind", keyword: "const", params: { allowedValue: "publish" }, message: "must be equal to constant" }];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.id !== void 0) {
              const _errs3 = errors;
              if (!validate53(data.id, { instancePath: instancePath + "/id", parentData: data, parentDataProperty: "id", rootData })) {
                vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.source !== void 0) {
                const _errs4 = errors;
                if (!validate377(data.source, { instancePath: instancePath + "/source", parentData: data, parentDataProperty: "source", rootData })) {
                  vErrors = vErrors === null ? validate377.errors : vErrors.concat(validate377.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.target !== void 0) {
                  const _errs5 = errors;
                  if (!validate390(data.target, { instancePath: instancePath + "/target", parentData: data, parentDataProperty: "target", rootData })) {
                    vErrors = vErrors === null ? validate390.errors : vErrors.concat(validate390.errors);
                    errors = vErrors.length;
                  }
                  var valid0 = _errs5 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.spec !== void 0) {
                    const _errs6 = errors;
                    if (!validate247(data.spec, { instancePath: instancePath + "/spec", parentData: data, parentDataProperty: "spec", rootData })) {
                      vErrors = vErrors === null ? validate247.errors : vErrors.concat(validate247.errors);
                      errors = vErrors.length;
                    }
                    var valid0 = _errs6 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.sim !== void 0) {
                      const _errs7 = errors;
                      if (!validate383(data.sim, { instancePath: instancePath + "/sim", parentData: data, parentDataProperty: "sim", rootData })) {
                        vErrors = vErrors === null ? validate383.errors : vErrors.concat(validate383.errors);
                        errors = vErrors.length;
                      }
                      var valid0 = _errs7 === errors;
                    } else {
                      var valid0 = true;
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate387.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate387.errors = vErrors;
  return errors === 0;
}
var schema102 = { "type": "object", "additionalProperties": false, "required": ["idempotency"], "properties": { "idempotency": { "type": "string", "enum": ["none", "inbox"] } } };
function validate400(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.idempotency === void 0 && (missing0 = "idempotency")) {
        validate400.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "idempotency")) {
            validate400.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.idempotency !== void 0) {
            let data0 = data.idempotency;
            if (typeof data0 !== "string") {
              validate400.errors = [{ instancePath: instancePath + "/idempotency", keyword: "type", params: { type: "string" }, message: "must be string" }];
              return false;
            }
            if (!(data0 === "none" || data0 === "inbox")) {
              validate400.errors = [{ instancePath: instancePath + "/idempotency", keyword: "enum", params: { allowedValues: schema102.properties.idempotency.enum }, message: "must be equal to one of the allowed values" }];
              return false;
            }
          }
        }
      }
    } else {
      validate400.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate400.errors = vErrors;
  return errors === 0;
}
function validate396(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.kind === void 0 && (missing0 = "kind") || data.id === void 0 && (missing0 = "id") || data.source === void 0 && (missing0 = "source") || data.target === void 0 && (missing0 = "target") || data.spec === void 0 && (missing0 = "spec")) {
        validate396.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "kind" || key0 === "id" || key0 === "source" || key0 === "target" || key0 === "spec" || key0 === "sim")) {
            validate396.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.kind !== void 0) {
            const _errs2 = errors;
            if ("consume" !== data.kind) {
              validate396.errors = [{ instancePath: instancePath + "/kind", keyword: "const", params: { allowedValue: "consume" }, message: "must be equal to constant" }];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.id !== void 0) {
              const _errs3 = errors;
              if (!validate53(data.id, { instancePath: instancePath + "/id", parentData: data, parentDataProperty: "id", rootData })) {
                vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.source !== void 0) {
                const _errs4 = errors;
                if (!validate390(data.source, { instancePath: instancePath + "/source", parentData: data, parentDataProperty: "source", rootData })) {
                  vErrors = vErrors === null ? validate390.errors : vErrors.concat(validate390.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.target !== void 0) {
                  const _errs5 = errors;
                  if (!validate377(data.target, { instancePath: instancePath + "/target", parentData: data, parentDataProperty: "target", rootData })) {
                    vErrors = vErrors === null ? validate377.errors : vErrors.concat(validate377.errors);
                    errors = vErrors.length;
                  }
                  var valid0 = _errs5 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.spec !== void 0) {
                    const _errs6 = errors;
                    if (!validate400(data.spec, { instancePath: instancePath + "/spec", parentData: data, parentDataProperty: "spec", rootData })) {
                      vErrors = vErrors === null ? validate400.errors : vErrors.concat(validate400.errors);
                      errors = vErrors.length;
                    }
                    var valid0 = _errs6 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.sim !== void 0) {
                      const _errs7 = errors;
                      if (!validate383(data.sim, { instancePath: instancePath + "/sim", parentData: data, parentDataProperty: "sim", rootData })) {
                        vErrors = vErrors === null ? validate383.errors : vErrors.concat(validate383.errors);
                        errors = vErrors.length;
                      }
                      var valid0 = _errs7 === errors;
                    } else {
                      var valid0 = true;
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate396.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate396.errors = vErrors;
  return errors === 0;
}
function validate403(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.kind === void 0 && (missing0 = "kind") || data.id === void 0 && (missing0 = "id") || data.source === void 0 && (missing0 = "source") || data.target === void 0 && (missing0 = "target") || data.spec === void 0 && (missing0 = "spec")) {
        validate403.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "kind" || key0 === "id" || key0 === "source" || key0 === "target" || key0 === "spec" || key0 === "sim")) {
            validate403.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.kind !== void 0) {
            const _errs2 = errors;
            if ("persistence" !== data.kind) {
              validate403.errors = [{ instancePath: instancePath + "/kind", keyword: "const", params: { allowedValue: "persistence" }, message: "must be equal to constant" }];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.id !== void 0) {
              const _errs3 = errors;
              if (!validate53(data.id, { instancePath: instancePath + "/id", parentData: data, parentDataProperty: "id", rootData })) {
                vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.source !== void 0) {
                const _errs4 = errors;
                if (!validate377(data.source, { instancePath: instancePath + "/source", parentData: data, parentDataProperty: "source", rootData })) {
                  vErrors = vErrors === null ? validate377.errors : vErrors.concat(validate377.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.target !== void 0) {
                  const _errs5 = errors;
                  if (!validate377(data.target, { instancePath: instancePath + "/target", parentData: data, parentDataProperty: "target", rootData })) {
                    vErrors = vErrors === null ? validate377.errors : vErrors.concat(validate377.errors);
                    errors = vErrors.length;
                  }
                  var valid0 = _errs5 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.spec !== void 0) {
                    const _errs6 = errors;
                    if (!validate247(data.spec, { instancePath: instancePath + "/spec", parentData: data, parentDataProperty: "spec", rootData })) {
                      vErrors = vErrors === null ? validate247.errors : vErrors.concat(validate247.errors);
                      errors = vErrors.length;
                    }
                    var valid0 = _errs6 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.sim !== void 0) {
                      const _errs7 = errors;
                      if (!validate383(data.sim, { instancePath: instancePath + "/sim", parentData: data, parentDataProperty: "sim", rootData })) {
                        vErrors = vErrors === null ? validate383.errors : vErrors.concat(validate383.errors);
                        errors = vErrors.length;
                      }
                      var valid0 = _errs7 === errors;
                    } else {
                      var valid0 = true;
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate403.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate403.errors = vErrors;
  return errors === 0;
}
function validate409(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.kind === void 0 && (missing0 = "kind") || data.id === void 0 && (missing0 = "id") || data.source === void 0 && (missing0 = "source") || data.target === void 0 && (missing0 = "target") || data.spec === void 0 && (missing0 = "spec")) {
        validate409.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "kind" || key0 === "id" || key0 === "source" || key0 === "target" || key0 === "spec" || key0 === "sim")) {
            validate409.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.kind !== void 0) {
            const _errs2 = errors;
            if ("cache" !== data.kind) {
              validate409.errors = [{ instancePath: instancePath + "/kind", keyword: "const", params: { allowedValue: "cache" }, message: "must be equal to constant" }];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.id !== void 0) {
              const _errs3 = errors;
              if (!validate53(data.id, { instancePath: instancePath + "/id", parentData: data, parentDataProperty: "id", rootData })) {
                vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.source !== void 0) {
                const _errs4 = errors;
                if (!validate377(data.source, { instancePath: instancePath + "/source", parentData: data, parentDataProperty: "source", rootData })) {
                  vErrors = vErrors === null ? validate377.errors : vErrors.concat(validate377.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.target !== void 0) {
                  const _errs5 = errors;
                  if (!validate377(data.target, { instancePath: instancePath + "/target", parentData: data, parentDataProperty: "target", rootData })) {
                    vErrors = vErrors === null ? validate377.errors : vErrors.concat(validate377.errors);
                    errors = vErrors.length;
                  }
                  var valid0 = _errs5 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.spec !== void 0) {
                    const _errs6 = errors;
                    if (!validate247(data.spec, { instancePath: instancePath + "/spec", parentData: data, parentDataProperty: "spec", rootData })) {
                      vErrors = vErrors === null ? validate247.errors : vErrors.concat(validate247.errors);
                      errors = vErrors.length;
                    }
                    var valid0 = _errs6 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.sim !== void 0) {
                      const _errs7 = errors;
                      if (!validate383(data.sim, { instancePath: instancePath + "/sim", parentData: data, parentDataProperty: "sim", rootData })) {
                        vErrors = vErrors === null ? validate383.errors : vErrors.concat(validate383.errors);
                        errors = vErrors.length;
                      }
                      var valid0 = _errs7 === errors;
                    } else {
                      var valid0 = true;
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate409.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate409.errors = vErrors;
  return errors === 0;
}
function validate420(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (typeof data === "string") {
      if (func2(data) > 500) {
        validate420.errors = [{ instancePath, keyword: "maxLength", params: { limit: 500 }, message: "must NOT have more than 500 characters" }];
        return false;
      } else {
        if (func2(data) < 1) {
          validate420.errors = [{ instancePath, keyword: "minLength", params: { limit: 1 }, message: "must NOT have fewer than 1 characters" }];
          return false;
        } else {
          if (!pattern4.test(data)) {
            validate420.errors = [{ instancePath, keyword: "pattern", params: { pattern: "^[^\\u0000-\\u001f\\u007f]+$" }, message: 'must match pattern "^[^\\u0000-\\u001f\\u007f]+$"' }];
            return false;
          }
        }
      }
    } else {
      validate420.errors = [{ instancePath, keyword: "type", params: { type: "string" }, message: "must be string" }];
      return false;
    }
  }
  validate420.errors = vErrors;
  return errors === 0;
}
function validate419(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      const _errs1 = errors;
      for (const key0 in data) {
        if (!(key0 === "intent")) {
          validate419.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
          return false;
          break;
        }
      }
      if (_errs1 === errors) {
        if (data.intent !== void 0) {
          if (!validate420(data.intent, { instancePath: instancePath + "/intent", parentData: data, parentDataProperty: "intent", rootData })) {
            vErrors = vErrors === null ? validate420.errors : vErrors.concat(validate420.errors);
            errors = vErrors.length;
          }
        }
      }
    } else {
      validate419.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate419.errors = vErrors;
  return errors === 0;
}
function validate415(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.kind === void 0 && (missing0 = "kind") || data.id === void 0 && (missing0 = "id") || data.source === void 0 && (missing0 = "source") || data.target === void 0 && (missing0 = "target") || data.spec === void 0 && (missing0 = "spec")) {
        validate415.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "kind" || key0 === "id" || key0 === "source" || key0 === "target" || key0 === "spec")) {
            validate415.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.kind !== void 0) {
            const _errs2 = errors;
            if ("draft" !== data.kind) {
              validate415.errors = [{ instancePath: instancePath + "/kind", keyword: "const", params: { allowedValue: "draft" }, message: "must be equal to constant" }];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.id !== void 0) {
              const _errs3 = errors;
              if (!validate53(data.id, { instancePath: instancePath + "/id", parentData: data, parentDataProperty: "id", rootData })) {
                vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.source !== void 0) {
                const _errs4 = errors;
                if (!validate377(data.source, { instancePath: instancePath + "/source", parentData: data, parentDataProperty: "source", rootData })) {
                  vErrors = vErrors === null ? validate377.errors : vErrors.concat(validate377.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.target !== void 0) {
                  const _errs5 = errors;
                  if (!validate377(data.target, { instancePath: instancePath + "/target", parentData: data, parentDataProperty: "target", rootData })) {
                    vErrors = vErrors === null ? validate377.errors : vErrors.concat(validate377.errors);
                    errors = vErrors.length;
                  }
                  var valid0 = _errs5 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.spec !== void 0) {
                    const _errs6 = errors;
                    if (!validate419(data.spec, { instancePath: instancePath + "/spec", parentData: data, parentDataProperty: "spec", rootData })) {
                      vErrors = vErrors === null ? validate419.errors : vErrors.concat(validate419.errors);
                      errors = vErrors.length;
                    }
                    var valid0 = _errs6 === errors;
                  } else {
                    var valid0 = true;
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate415.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate415.errors = vErrors;
  return errors === 0;
}
function validate427(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      const _errs1 = errors;
      for (const key0 in data) {
        if (!(key0 === "description")) {
          validate427.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
          return false;
          break;
        }
      }
      if (_errs1 === errors) {
        if (data.description !== void 0) {
          if (!validate420(data.description, { instancePath: instancePath + "/description", parentData: data, parentDataProperty: "description", rootData })) {
            vErrors = vErrors === null ? validate420.errors : vErrors.concat(validate420.errors);
            errors = vErrors.length;
          }
        }
      }
    } else {
      validate427.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate427.errors = vErrors;
  return errors === 0;
}
function validate423(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.kind === void 0 && (missing0 = "kind") || data.id === void 0 && (missing0 = "id") || data.source === void 0 && (missing0 = "source") || data.target === void 0 && (missing0 = "target") || data.spec === void 0 && (missing0 = "spec")) {
        validate423.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "kind" || key0 === "id" || key0 === "source" || key0 === "target" || key0 === "spec")) {
            validate423.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.kind !== void 0) {
            const _errs2 = errors;
            if ("uses" !== data.kind) {
              validate423.errors = [{ instancePath: instancePath + "/kind", keyword: "const", params: { allowedValue: "uses" }, message: "must be equal to constant" }];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.id !== void 0) {
              const _errs3 = errors;
              if (!validate53(data.id, { instancePath: instancePath + "/id", parentData: data, parentDataProperty: "id", rootData })) {
                vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.source !== void 0) {
                const _errs4 = errors;
                if (!validate377(data.source, { instancePath: instancePath + "/source", parentData: data, parentDataProperty: "source", rootData })) {
                  vErrors = vErrors === null ? validate377.errors : vErrors.concat(validate377.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.target !== void 0) {
                  const _errs5 = errors;
                  if (!validate377(data.target, { instancePath: instancePath + "/target", parentData: data, parentDataProperty: "target", rootData })) {
                    vErrors = vErrors === null ? validate377.errors : vErrors.concat(validate377.errors);
                    errors = vErrors.length;
                  }
                  var valid0 = _errs5 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.spec !== void 0) {
                    const _errs6 = errors;
                    if (!validate427(data.spec, { instancePath: instancePath + "/spec", parentData: data, parentDataProperty: "spec", rootData })) {
                      vErrors = vErrors === null ? validate427.errors : vErrors.concat(validate427.errors);
                      errors = vErrors.length;
                    }
                    var valid0 = _errs6 === errors;
                  } else {
                    var valid0 = true;
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate423.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate423.errors = vErrors;
  return errors === 0;
}
function validate374(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      const tag0 = data.kind;
      if (typeof tag0 == "string") {
        if (tag0 === "http") {
          if (!validate375(data, { instancePath, parentData, parentDataProperty, rootData })) {
            vErrors = vErrors === null ? validate375.errors : vErrors.concat(validate375.errors);
            errors = vErrors.length;
          }
        } else if (tag0 === "publish") {
          if (!validate387(data, { instancePath, parentData, parentDataProperty, rootData })) {
            vErrors = vErrors === null ? validate387.errors : vErrors.concat(validate387.errors);
            errors = vErrors.length;
          }
        } else if (tag0 === "consume") {
          if (!validate396(data, { instancePath, parentData, parentDataProperty, rootData })) {
            vErrors = vErrors === null ? validate396.errors : vErrors.concat(validate396.errors);
            errors = vErrors.length;
          }
        } else if (tag0 === "persistence") {
          if (!validate403(data, { instancePath, parentData, parentDataProperty, rootData })) {
            vErrors = vErrors === null ? validate403.errors : vErrors.concat(validate403.errors);
            errors = vErrors.length;
          }
        } else if (tag0 === "cache") {
          if (!validate409(data, { instancePath, parentData, parentDataProperty, rootData })) {
            vErrors = vErrors === null ? validate409.errors : vErrors.concat(validate409.errors);
            errors = vErrors.length;
          }
        } else if (tag0 === "draft") {
          if (!validate415(data, { instancePath, parentData, parentDataProperty, rootData })) {
            vErrors = vErrors === null ? validate415.errors : vErrors.concat(validate415.errors);
            errors = vErrors.length;
          }
        } else if (tag0 === "uses") {
          if (!validate423(data, { instancePath, parentData, parentDataProperty, rootData })) {
            vErrors = vErrors === null ? validate423.errors : vErrors.concat(validate423.errors);
            errors = vErrors.length;
          }
        } else {
          validate374.errors = [{ instancePath, keyword: "discriminator", params: { error: "mapping", tag: "kind", tagValue: tag0 }, message: 'value of tag "kind" must be in oneOf' }];
          return false;
        }
      } else {
        validate374.errors = [{ instancePath, keyword: "discriminator", params: { error: "tag", tag: "kind", tagValue: tag0 }, message: 'tag "kind" must be string' }];
        return false;
      }
    } else {
      validate374.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate374.errors = vErrors;
  return errors === 0;
}
var schema111 = { "type": "object", "additionalProperties": false, "properties": { "fill": { "type": "string", "enum": ["none", "slate", "green", "blue", "amber", "red", "violet", "orange", "lime", "teal", "cyan", "indigo", "pink"] }, "textColor": { "$ref": "#/$defs/ColorToken" }, "fontSize": { "$ref": "#/$defs/FontSize" }, "fontFamily": { "$ref": "#/$defs/FontFamily" }, "bold": { "type": "boolean" }, "italic": { "type": "boolean" }, "align": { "type": "string", "enum": ["left", "center", "right"] }, "stroke": { "type": "string", "enum": ["solid", "dashed", "dotted"] }, "strokeWidth": { "type": "string", "enum": ["thin", "medium", "thick"] }, "arrowheads": { "type": "string", "enum": ["none", "end", "both"] } } };
function validate442(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      const _errs1 = errors;
      for (const key0 in data) {
        if (!func1.call(schema111.properties, key0)) {
          validate442.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
          return false;
          break;
        }
      }
      if (_errs1 === errors) {
        if (data.fill !== void 0) {
          let data0 = data.fill;
          const _errs2 = errors;
          if (typeof data0 !== "string") {
            validate442.errors = [{ instancePath: instancePath + "/fill", keyword: "type", params: { type: "string" }, message: "must be string" }];
            return false;
          }
          if (!(data0 === "none" || data0 === "slate" || data0 === "green" || data0 === "blue" || data0 === "amber" || data0 === "red" || data0 === "violet" || data0 === "orange" || data0 === "lime" || data0 === "teal" || data0 === "cyan" || data0 === "indigo" || data0 === "pink")) {
            validate442.errors = [{ instancePath: instancePath + "/fill", keyword: "enum", params: { allowedValues: schema111.properties.fill.enum }, message: "must be equal to one of the allowed values" }];
            return false;
          }
          var valid0 = _errs2 === errors;
        } else {
          var valid0 = true;
        }
        if (valid0) {
          if (data.textColor !== void 0) {
            const _errs4 = errors;
            if (!validate76(data.textColor, { instancePath: instancePath + "/textColor", parentData: data, parentDataProperty: "textColor", rootData })) {
              vErrors = vErrors === null ? validate76.errors : vErrors.concat(validate76.errors);
              errors = vErrors.length;
            }
            var valid0 = _errs4 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.fontSize !== void 0) {
              const _errs5 = errors;
              if (!validate79(data.fontSize, { instancePath: instancePath + "/fontSize", parentData: data, parentDataProperty: "fontSize", rootData })) {
                vErrors = vErrors === null ? validate79.errors : vErrors.concat(validate79.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs5 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.fontFamily !== void 0) {
                const _errs6 = errors;
                if (!validate81(data.fontFamily, { instancePath: instancePath + "/fontFamily", parentData: data, parentDataProperty: "fontFamily", rootData })) {
                  vErrors = vErrors === null ? validate81.errors : vErrors.concat(validate81.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs6 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.bold !== void 0) {
                  const _errs7 = errors;
                  if (typeof data.bold !== "boolean") {
                    validate442.errors = [{ instancePath: instancePath + "/bold", keyword: "type", params: { type: "boolean" }, message: "must be boolean" }];
                    return false;
                  }
                  var valid0 = _errs7 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.italic !== void 0) {
                    const _errs9 = errors;
                    if (typeof data.italic !== "boolean") {
                      validate442.errors = [{ instancePath: instancePath + "/italic", keyword: "type", params: { type: "boolean" }, message: "must be boolean" }];
                      return false;
                    }
                    var valid0 = _errs9 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.align !== void 0) {
                      let data6 = data.align;
                      const _errs11 = errors;
                      if (typeof data6 !== "string") {
                        validate442.errors = [{ instancePath: instancePath + "/align", keyword: "type", params: { type: "string" }, message: "must be string" }];
                        return false;
                      }
                      if (!(data6 === "left" || data6 === "center" || data6 === "right")) {
                        validate442.errors = [{ instancePath: instancePath + "/align", keyword: "enum", params: { allowedValues: schema111.properties.align.enum }, message: "must be equal to one of the allowed values" }];
                        return false;
                      }
                      var valid0 = _errs11 === errors;
                    } else {
                      var valid0 = true;
                    }
                    if (valid0) {
                      if (data.stroke !== void 0) {
                        let data7 = data.stroke;
                        const _errs13 = errors;
                        if (typeof data7 !== "string") {
                          validate442.errors = [{ instancePath: instancePath + "/stroke", keyword: "type", params: { type: "string" }, message: "must be string" }];
                          return false;
                        }
                        if (!(data7 === "solid" || data7 === "dashed" || data7 === "dotted")) {
                          validate442.errors = [{ instancePath: instancePath + "/stroke", keyword: "enum", params: { allowedValues: schema111.properties.stroke.enum }, message: "must be equal to one of the allowed values" }];
                          return false;
                        }
                        var valid0 = _errs13 === errors;
                      } else {
                        var valid0 = true;
                      }
                      if (valid0) {
                        if (data.strokeWidth !== void 0) {
                          let data8 = data.strokeWidth;
                          const _errs15 = errors;
                          if (typeof data8 !== "string") {
                            validate442.errors = [{ instancePath: instancePath + "/strokeWidth", keyword: "type", params: { type: "string" }, message: "must be string" }];
                            return false;
                          }
                          if (!(data8 === "thin" || data8 === "medium" || data8 === "thick")) {
                            validate442.errors = [{ instancePath: instancePath + "/strokeWidth", keyword: "enum", params: { allowedValues: schema111.properties.strokeWidth.enum }, message: "must be equal to one of the allowed values" }];
                            return false;
                          }
                          var valid0 = _errs15 === errors;
                        } else {
                          var valid0 = true;
                        }
                        if (valid0) {
                          if (data.arrowheads !== void 0) {
                            let data9 = data.arrowheads;
                            const _errs17 = errors;
                            if (typeof data9 !== "string") {
                              validate442.errors = [{ instancePath: instancePath + "/arrowheads", keyword: "type", params: { type: "string" }, message: "must be string" }];
                              return false;
                            }
                            if (!(data9 === "none" || data9 === "end" || data9 === "both")) {
                              validate442.errors = [{ instancePath: instancePath + "/arrowheads", keyword: "enum", params: { allowedValues: schema111.properties.arrowheads.enum }, message: "must be equal to one of the allowed values" }];
                              return false;
                            }
                            var valid0 = _errs17 === errors;
                          } else {
                            var valid0 = true;
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate442.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate442.errors = vErrors;
  return errors === 0;
}
function validate438(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.id === void 0 && (missing0 = "id") || data.name === void 0 && (missing0 = "name")) {
        validate438.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "id" || key0 === "name" || key0 === "linkPageId" || key0 === "style")) {
            validate438.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.id !== void 0) {
            const _errs2 = errors;
            if (!validate53(data.id, { instancePath: instancePath + "/id", parentData: data, parentDataProperty: "id", rootData })) {
              vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
              errors = vErrors.length;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.name !== void 0) {
              const _errs3 = errors;
              if (!validate55(data.name, { instancePath: instancePath + "/name", parentData: data, parentDataProperty: "name", rootData })) {
                vErrors = vErrors === null ? validate55.errors : vErrors.concat(validate55.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.linkPageId !== void 0) {
                const _errs4 = errors;
                if (!validate53(data.linkPageId, { instancePath: instancePath + "/linkPageId", parentData: data, parentDataProperty: "linkPageId", rootData })) {
                  vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.style !== void 0) {
                  const _errs5 = errors;
                  if (!validate442(data.style, { instancePath: instancePath + "/style", parentData: data, parentDataProperty: "style", rootData })) {
                    vErrors = vErrors === null ? validate442.errors : vErrors.concat(validate442.errors);
                    errors = vErrors.length;
                  }
                  var valid0 = _errs5 === errors;
                } else {
                  var valid0 = true;
                }
              }
            }
          }
        }
      }
    } else {
      validate438.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate438.errors = vErrors;
  return errors === 0;
}
var schema112 = { "type": "object", "additionalProperties": false, "required": ["id", "name", "kind", "version", "fields"], "properties": { "id": { "$ref": "#/$defs/Id" }, "name": { "$ref": "#/$defs/Identifier" }, "kind": { "type": "string", "enum": ["request", "response", "message", "entity"] }, "version": { "type": "integer", "minimum": 1, "maximum": 1e3 }, "fields": { "type": "array", "maxItems": 64, "items": { "$ref": "#/$defs/ContractField" } } } };
var schema113 = { "type": "object", "additionalProperties": false, "required": ["name", "type", "list", "required"], "properties": { "name": { "$ref": "#/$defs/Identifier" }, "type": { "type": "string", "enum": ["string", "int", "long", "decimal", "bool", "datetime", "guid", "ref"] }, "refContractId": { "$ref": "#/$defs/Id" }, "list": { "type": "boolean" }, "required": { "type": "boolean" } } };
function validate451(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.name === void 0 && (missing0 = "name") || data.type === void 0 && (missing0 = "type") || data.list === void 0 && (missing0 = "list") || data.required === void 0 && (missing0 = "required")) {
        validate451.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "name" || key0 === "type" || key0 === "refContractId" || key0 === "list" || key0 === "required")) {
            validate451.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.name !== void 0) {
            const _errs2 = errors;
            if (!validate126(data.name, { instancePath: instancePath + "/name", parentData: data, parentDataProperty: "name", rootData })) {
              vErrors = vErrors === null ? validate126.errors : vErrors.concat(validate126.errors);
              errors = vErrors.length;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.type !== void 0) {
              let data1 = data.type;
              const _errs3 = errors;
              if (typeof data1 !== "string") {
                validate451.errors = [{ instancePath: instancePath + "/type", keyword: "type", params: { type: "string" }, message: "must be string" }];
                return false;
              }
              if (!(data1 === "string" || data1 === "int" || data1 === "long" || data1 === "decimal" || data1 === "bool" || data1 === "datetime" || data1 === "guid" || data1 === "ref")) {
                validate451.errors = [{ instancePath: instancePath + "/type", keyword: "enum", params: { allowedValues: schema113.properties.type.enum }, message: "must be equal to one of the allowed values" }];
                return false;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.refContractId !== void 0) {
                const _errs5 = errors;
                if (!validate53(data.refContractId, { instancePath: instancePath + "/refContractId", parentData: data, parentDataProperty: "refContractId", rootData })) {
                  vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs5 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.list !== void 0) {
                  const _errs6 = errors;
                  if (typeof data.list !== "boolean") {
                    validate451.errors = [{ instancePath: instancePath + "/list", keyword: "type", params: { type: "boolean" }, message: "must be boolean" }];
                    return false;
                  }
                  var valid0 = _errs6 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.required !== void 0) {
                    const _errs8 = errors;
                    if (typeof data.required !== "boolean") {
                      validate451.errors = [{ instancePath: instancePath + "/required", keyword: "type", params: { type: "boolean" }, message: "must be boolean" }];
                      return false;
                    }
                    var valid0 = _errs8 === errors;
                  } else {
                    var valid0 = true;
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate451.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate451.errors = vErrors;
  return errors === 0;
}
function validate448(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.id === void 0 && (missing0 = "id") || data.name === void 0 && (missing0 = "name") || data.kind === void 0 && (missing0 = "kind") || data.version === void 0 && (missing0 = "version") || data.fields === void 0 && (missing0 = "fields")) {
        validate448.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "id" || key0 === "name" || key0 === "kind" || key0 === "version" || key0 === "fields")) {
            validate448.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.id !== void 0) {
            const _errs2 = errors;
            if (!validate53(data.id, { instancePath: instancePath + "/id", parentData: data, parentDataProperty: "id", rootData })) {
              vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
              errors = vErrors.length;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.name !== void 0) {
              const _errs3 = errors;
              if (!validate126(data.name, { instancePath: instancePath + "/name", parentData: data, parentDataProperty: "name", rootData })) {
                vErrors = vErrors === null ? validate126.errors : vErrors.concat(validate126.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.kind !== void 0) {
                let data2 = data.kind;
                const _errs4 = errors;
                if (typeof data2 !== "string") {
                  validate448.errors = [{ instancePath: instancePath + "/kind", keyword: "type", params: { type: "string" }, message: "must be string" }];
                  return false;
                }
                if (!(data2 === "request" || data2 === "response" || data2 === "message" || data2 === "entity")) {
                  validate448.errors = [{ instancePath: instancePath + "/kind", keyword: "enum", params: { allowedValues: schema112.properties.kind.enum }, message: "must be equal to one of the allowed values" }];
                  return false;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.version !== void 0) {
                  let data3 = data.version;
                  const _errs6 = errors;
                  if (!(typeof data3 == "number" && (!(data3 % 1) && !isNaN(data3)) && isFinite(data3))) {
                    validate448.errors = [{ instancePath: instancePath + "/version", keyword: "type", params: { type: "integer" }, message: "must be integer" }];
                    return false;
                  }
                  if (errors === _errs6) {
                    if (typeof data3 == "number" && isFinite(data3)) {
                      if (data3 > 1e3 || isNaN(data3)) {
                        validate448.errors = [{ instancePath: instancePath + "/version", keyword: "maximum", params: { comparison: "<=", limit: 1e3 }, message: "must be <= 1000" }];
                        return false;
                      } else {
                        if (data3 < 1 || isNaN(data3)) {
                          validate448.errors = [{ instancePath: instancePath + "/version", keyword: "minimum", params: { comparison: ">=", limit: 1 }, message: "must be >= 1" }];
                          return false;
                        }
                      }
                    }
                  }
                  var valid0 = _errs6 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.fields !== void 0) {
                    let data4 = data.fields;
                    const _errs8 = errors;
                    if (errors === _errs8) {
                      if (Array.isArray(data4)) {
                        if (data4.length > 64) {
                          validate448.errors = [{ instancePath: instancePath + "/fields", keyword: "maxItems", params: { limit: 64 }, message: "must NOT have more than 64 items" }];
                          return false;
                        } else {
                          var valid1 = true;
                          const len0 = data4.length;
                          for (let i0 = 0; i0 < len0; i0++) {
                            const _errs10 = errors;
                            if (!validate451(data4[i0], { instancePath: instancePath + "/fields/" + i0, parentData: data4, parentDataProperty: i0, rootData })) {
                              vErrors = vErrors === null ? validate451.errors : vErrors.concat(validate451.errors);
                              errors = vErrors.length;
                            }
                            var valid1 = _errs10 === errors;
                            if (!valid1) {
                              break;
                            }
                          }
                        }
                      } else {
                        validate448.errors = [{ instancePath: instancePath + "/fields", keyword: "type", params: { type: "array" }, message: "must be array" }];
                        return false;
                      }
                    }
                    var valid0 = _errs8 === errors;
                  } else {
                    var valid0 = true;
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate448.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate448.errors = vErrors;
  return errors === 0;
}
function validate462(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (!(typeof data == "number" && (!(data % 1) && !isNaN(data)) && isFinite(data))) {
    validate462.errors = [{ instancePath, keyword: "type", params: { type: "integer" }, message: "must be integer" }];
    return false;
  }
  if (errors === 0) {
    if (typeof data == "number" && isFinite(data)) {
      if (data > 1e5 || isNaN(data)) {
        validate462.errors = [{ instancePath, keyword: "maximum", params: { comparison: "<=", limit: 1e5 }, message: "must be <= 100000" }];
        return false;
      } else {
        if (data < -1e5 || isNaN(data)) {
          validate462.errors = [{ instancePath, keyword: "minimum", params: { comparison: ">=", limit: -1e5 }, message: "must be >= -100000" }];
          return false;
        }
      }
    }
  }
  validate462.errors = vErrors;
  return errors === 0;
}
function validate465(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (!(typeof data == "number" && (!(data % 1) && !isNaN(data)) && isFinite(data))) {
    validate465.errors = [{ instancePath, keyword: "type", params: { type: "integer" }, message: "must be integer" }];
    return false;
  }
  if (errors === 0) {
    if (typeof data == "number" && isFinite(data)) {
      if (data > 2e3 || isNaN(data)) {
        validate465.errors = [{ instancePath, keyword: "maximum", params: { comparison: "<=", limit: 2e3 }, message: "must be <= 2000" }];
        return false;
      } else {
        if (data < 120 || isNaN(data)) {
          validate465.errors = [{ instancePath, keyword: "minimum", params: { comparison: ">=", limit: 120 }, message: "must be >= 120" }];
          return false;
        }
      }
    }
  }
  validate465.errors = vErrors;
  return errors === 0;
}
function validate467(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (!(typeof data == "number" && (!(data % 1) && !isNaN(data)) && isFinite(data))) {
    validate467.errors = [{ instancePath, keyword: "type", params: { type: "integer" }, message: "must be integer" }];
    return false;
  }
  if (errors === 0) {
    if (typeof data == "number" && isFinite(data)) {
      if (data > 2e3 || isNaN(data)) {
        validate467.errors = [{ instancePath, keyword: "maximum", params: { comparison: "<=", limit: 2e3 }, message: "must be <= 2000" }];
        return false;
      } else {
        if (data < 48 || isNaN(data)) {
          validate467.errors = [{ instancePath, keyword: "minimum", params: { comparison: ">=", limit: 48 }, message: "must be >= 48" }];
          return false;
        }
      }
    }
  }
  validate467.errors = vErrors;
  return errors === 0;
}
function validate469(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (!(typeof data == "number" && (!(data % 1) && !isNaN(data)) && isFinite(data))) {
    validate469.errors = [{ instancePath, keyword: "type", params: { type: "integer" }, message: "must be integer" }];
    return false;
  }
  if (errors === 0) {
    if (typeof data == "number" && isFinite(data)) {
      if (data > 1e3 || isNaN(data)) {
        validate469.errors = [{ instancePath, keyword: "maximum", params: { comparison: "<=", limit: 1e3 }, message: "must be <= 1000" }];
        return false;
      } else {
        if (data < -1e3 || isNaN(data)) {
          validate469.errors = [{ instancePath, keyword: "minimum", params: { comparison: ">=", limit: -1e3 }, message: "must be >= -1000" }];
          return false;
        }
      }
    }
  }
  validate469.errors = vErrors;
  return errors === 0;
}
function validate460(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.nodeId === void 0 && (missing0 = "nodeId") || data.x === void 0 && (missing0 = "x") || data.y === void 0 && (missing0 = "y")) {
        validate460.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "nodeId" || key0 === "x" || key0 === "y" || key0 === "width" || key0 === "height" || key0 === "layer")) {
            validate460.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.nodeId !== void 0) {
            const _errs2 = errors;
            if (!validate53(data.nodeId, { instancePath: instancePath + "/nodeId", parentData: data, parentDataProperty: "nodeId", rootData })) {
              vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
              errors = vErrors.length;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.x !== void 0) {
              const _errs3 = errors;
              if (!validate462(data.x, { instancePath: instancePath + "/x", parentData: data, parentDataProperty: "x", rootData })) {
                vErrors = vErrors === null ? validate462.errors : vErrors.concat(validate462.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.y !== void 0) {
                const _errs4 = errors;
                if (!validate462(data.y, { instancePath: instancePath + "/y", parentData: data, parentDataProperty: "y", rootData })) {
                  vErrors = vErrors === null ? validate462.errors : vErrors.concat(validate462.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.width !== void 0) {
                  const _errs5 = errors;
                  if (!validate465(data.width, { instancePath: instancePath + "/width", parentData: data, parentDataProperty: "width", rootData })) {
                    vErrors = vErrors === null ? validate465.errors : vErrors.concat(validate465.errors);
                    errors = vErrors.length;
                  }
                  var valid0 = _errs5 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.height !== void 0) {
                    const _errs6 = errors;
                    if (!validate467(data.height, { instancePath: instancePath + "/height", parentData: data, parentDataProperty: "height", rootData })) {
                      vErrors = vErrors === null ? validate467.errors : vErrors.concat(validate467.errors);
                      errors = vErrors.length;
                    }
                    var valid0 = _errs6 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.layer !== void 0) {
                      const _errs7 = errors;
                      if (!validate469(data.layer, { instancePath: instancePath + "/layer", parentData: data, parentDataProperty: "layer", rootData })) {
                        vErrors = vErrors === null ? validate469.errors : vErrors.concat(validate469.errors);
                        errors = vErrors.length;
                      }
                      var valid0 = _errs7 === errors;
                    } else {
                      var valid0 = true;
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate460.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate460.errors = vErrors;
  return errors === 0;
}
function validate472(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.serviceId === void 0 && (missing0 = "serviceId") || data.x === void 0 && (missing0 = "x") || data.y === void 0 && (missing0 = "y")) {
        validate472.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "serviceId" || key0 === "x" || key0 === "y" || key0 === "width" || key0 === "height" || key0 === "layer")) {
            validate472.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.serviceId !== void 0) {
            const _errs2 = errors;
            if (!validate53(data.serviceId, { instancePath: instancePath + "/serviceId", parentData: data, parentDataProperty: "serviceId", rootData })) {
              vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
              errors = vErrors.length;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.x !== void 0) {
              const _errs3 = errors;
              if (!validate462(data.x, { instancePath: instancePath + "/x", parentData: data, parentDataProperty: "x", rootData })) {
                vErrors = vErrors === null ? validate462.errors : vErrors.concat(validate462.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.y !== void 0) {
                const _errs4 = errors;
                if (!validate462(data.y, { instancePath: instancePath + "/y", parentData: data, parentDataProperty: "y", rootData })) {
                  vErrors = vErrors === null ? validate462.errors : vErrors.concat(validate462.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.width !== void 0) {
                  const _errs5 = errors;
                  if (!validate465(data.width, { instancePath: instancePath + "/width", parentData: data, parentDataProperty: "width", rootData })) {
                    vErrors = vErrors === null ? validate465.errors : vErrors.concat(validate465.errors);
                    errors = vErrors.length;
                  }
                  var valid0 = _errs5 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.height !== void 0) {
                    const _errs6 = errors;
                    if (!validate467(data.height, { instancePath: instancePath + "/height", parentData: data, parentDataProperty: "height", rootData })) {
                      vErrors = vErrors === null ? validate467.errors : vErrors.concat(validate467.errors);
                      errors = vErrors.length;
                    }
                    var valid0 = _errs6 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.layer !== void 0) {
                      const _errs7 = errors;
                      if (!validate469(data.layer, { instancePath: instancePath + "/layer", parentData: data, parentDataProperty: "layer", rootData })) {
                        vErrors = vErrors === null ? validate469.errors : vErrors.concat(validate469.errors);
                        errors = vErrors.length;
                      }
                      var valid0 = _errs7 === errors;
                    } else {
                      var valid0 = true;
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate472.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate472.errors = vErrors;
  return errors === 0;
}
function validate480(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.stageId === void 0 && (missing0 = "stageId") || data.x === void 0 && (missing0 = "x") || data.y === void 0 && (missing0 = "y")) {
        validate480.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "stageId" || key0 === "x" || key0 === "y" || key0 === "width" || key0 === "height" || key0 === "layer")) {
            validate480.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.stageId !== void 0) {
            const _errs2 = errors;
            if (!validate53(data.stageId, { instancePath: instancePath + "/stageId", parentData: data, parentDataProperty: "stageId", rootData })) {
              vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
              errors = vErrors.length;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.x !== void 0) {
              const _errs3 = errors;
              if (!validate462(data.x, { instancePath: instancePath + "/x", parentData: data, parentDataProperty: "x", rootData })) {
                vErrors = vErrors === null ? validate462.errors : vErrors.concat(validate462.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.y !== void 0) {
                const _errs4 = errors;
                if (!validate462(data.y, { instancePath: instancePath + "/y", parentData: data, parentDataProperty: "y", rootData })) {
                  vErrors = vErrors === null ? validate462.errors : vErrors.concat(validate462.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.width !== void 0) {
                  const _errs5 = errors;
                  if (!validate465(data.width, { instancePath: instancePath + "/width", parentData: data, parentDataProperty: "width", rootData })) {
                    vErrors = vErrors === null ? validate465.errors : vErrors.concat(validate465.errors);
                    errors = vErrors.length;
                  }
                  var valid0 = _errs5 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.height !== void 0) {
                    const _errs6 = errors;
                    if (!validate467(data.height, { instancePath: instancePath + "/height", parentData: data, parentDataProperty: "height", rootData })) {
                      vErrors = vErrors === null ? validate467.errors : vErrors.concat(validate467.errors);
                      errors = vErrors.length;
                    }
                    var valid0 = _errs6 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.layer !== void 0) {
                      const _errs7 = errors;
                      if (!validate469(data.layer, { instancePath: instancePath + "/layer", parentData: data, parentDataProperty: "layer", rootData })) {
                        vErrors = vErrors === null ? validate469.errors : vErrors.concat(validate469.errors);
                        errors = vErrors.length;
                      }
                      var valid0 = _errs7 === errors;
                    } else {
                      var valid0 = true;
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate480.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate480.errors = vErrors;
  return errors === 0;
}
function validate488(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.groupId === void 0 && (missing0 = "groupId") || data.x === void 0 && (missing0 = "x") || data.y === void 0 && (missing0 = "y") || data.width === void 0 && (missing0 = "width") || data.height === void 0 && (missing0 = "height")) {
        validate488.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "groupId" || key0 === "x" || key0 === "y" || key0 === "width" || key0 === "height" || key0 === "collapsed")) {
            validate488.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.groupId !== void 0) {
            const _errs2 = errors;
            if (!validate53(data.groupId, { instancePath: instancePath + "/groupId", parentData: data, parentDataProperty: "groupId", rootData })) {
              vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
              errors = vErrors.length;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.x !== void 0) {
              const _errs3 = errors;
              if (!validate462(data.x, { instancePath: instancePath + "/x", parentData: data, parentDataProperty: "x", rootData })) {
                vErrors = vErrors === null ? validate462.errors : vErrors.concat(validate462.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.y !== void 0) {
                const _errs4 = errors;
                if (!validate462(data.y, { instancePath: instancePath + "/y", parentData: data, parentDataProperty: "y", rootData })) {
                  vErrors = vErrors === null ? validate462.errors : vErrors.concat(validate462.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.width !== void 0) {
                  let data3 = data.width;
                  const _errs5 = errors;
                  if (!(typeof data3 == "number" && (!(data3 % 1) && !isNaN(data3)) && isFinite(data3))) {
                    validate488.errors = [{ instancePath: instancePath + "/width", keyword: "type", params: { type: "integer" }, message: "must be integer" }];
                    return false;
                  }
                  if (errors === _errs5) {
                    if (typeof data3 == "number" && isFinite(data3)) {
                      if (data3 > 1e5 || isNaN(data3)) {
                        validate488.errors = [{ instancePath: instancePath + "/width", keyword: "maximum", params: { comparison: "<=", limit: 1e5 }, message: "must be <= 100000" }];
                        return false;
                      } else {
                        if (data3 < 1 || isNaN(data3)) {
                          validate488.errors = [{ instancePath: instancePath + "/width", keyword: "minimum", params: { comparison: ">=", limit: 1 }, message: "must be >= 1" }];
                          return false;
                        }
                      }
                    }
                  }
                  var valid0 = _errs5 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.height !== void 0) {
                    let data4 = data.height;
                    const _errs7 = errors;
                    if (!(typeof data4 == "number" && (!(data4 % 1) && !isNaN(data4)) && isFinite(data4))) {
                      validate488.errors = [{ instancePath: instancePath + "/height", keyword: "type", params: { type: "integer" }, message: "must be integer" }];
                      return false;
                    }
                    if (errors === _errs7) {
                      if (typeof data4 == "number" && isFinite(data4)) {
                        if (data4 > 1e5 || isNaN(data4)) {
                          validate488.errors = [{ instancePath: instancePath + "/height", keyword: "maximum", params: { comparison: "<=", limit: 1e5 }, message: "must be <= 100000" }];
                          return false;
                        } else {
                          if (data4 < 1 || isNaN(data4)) {
                            validate488.errors = [{ instancePath: instancePath + "/height", keyword: "minimum", params: { comparison: ">=", limit: 1 }, message: "must be >= 1" }];
                            return false;
                          }
                        }
                      }
                    }
                    var valid0 = _errs7 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.collapsed !== void 0) {
                      let data5 = data.collapsed;
                      const _errs9 = errors;
                      if (typeof data5 !== "boolean") {
                        validate488.errors = [{ instancePath: instancePath + "/collapsed", keyword: "type", params: { type: "boolean" }, message: "must be boolean" }];
                        return false;
                      }
                      if (true !== data5) {
                        validate488.errors = [{ instancePath: instancePath + "/collapsed", keyword: "const", params: { allowedValue: true }, message: "must be equal to constant" }];
                        return false;
                      }
                      var valid0 = _errs9 === errors;
                    } else {
                      var valid0 = true;
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate488.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate488.errors = vErrors;
  return errors === 0;
}
function validate493(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.x === void 0 && (missing0 = "x") || data.y === void 0 && (missing0 = "y") || data.zoom === void 0 && (missing0 = "zoom")) {
        validate493.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "x" || key0 === "y" || key0 === "zoom")) {
            validate493.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.x !== void 0) {
            const _errs2 = errors;
            if (!validate462(data.x, { instancePath: instancePath + "/x", parentData: data, parentDataProperty: "x", rootData })) {
              vErrors = vErrors === null ? validate462.errors : vErrors.concat(validate462.errors);
              errors = vErrors.length;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.y !== void 0) {
              const _errs3 = errors;
              if (!validate462(data.y, { instancePath: instancePath + "/y", parentData: data, parentDataProperty: "y", rootData })) {
                vErrors = vErrors === null ? validate462.errors : vErrors.concat(validate462.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.zoom !== void 0) {
                let data2 = data.zoom;
                const _errs4 = errors;
                if (errors === _errs4) {
                  if (typeof data2 == "number" && isFinite(data2)) {
                    if (data2 > 4 || isNaN(data2)) {
                      validate493.errors = [{ instancePath: instancePath + "/zoom", keyword: "maximum", params: { comparison: "<=", limit: 4 }, message: "must be <= 4" }];
                      return false;
                    } else {
                      if (data2 < 0.1 || isNaN(data2)) {
                        validate493.errors = [{ instancePath: instancePath + "/zoom", keyword: "minimum", params: { comparison: ">=", limit: 0.1 }, message: "must be >= 0.1" }];
                        return false;
                      }
                    }
                  } else {
                    validate493.errors = [{ instancePath: instancePath + "/zoom", keyword: "type", params: { type: "number" }, message: "must be number" }];
                    return false;
                  }
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
            }
          }
        }
      }
    } else {
      validate493.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate493.errors = vErrors;
  return errors === 0;
}
function validate459(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.nodes === void 0 && (missing0 = "nodes") || data.groups === void 0 && (missing0 = "groups") || data.viewport === void 0 && (missing0 = "viewport")) {
        validate459.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "nodes" || key0 === "services" || key0 === "stages" || key0 === "groups" || key0 === "collapsed" || key0 === "viewport")) {
            validate459.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.nodes !== void 0) {
            let data0 = data.nodes;
            const _errs2 = errors;
            if (errors === _errs2) {
              if (Array.isArray(data0)) {
                if (data0.length > 100) {
                  validate459.errors = [{ instancePath: instancePath + "/nodes", keyword: "maxItems", params: { limit: 100 }, message: "must NOT have more than 100 items" }];
                  return false;
                } else {
                  var valid1 = true;
                  const len0 = data0.length;
                  for (let i0 = 0; i0 < len0; i0++) {
                    const _errs4 = errors;
                    if (!validate460(data0[i0], { instancePath: instancePath + "/nodes/" + i0, parentData: data0, parentDataProperty: i0, rootData })) {
                      vErrors = vErrors === null ? validate460.errors : vErrors.concat(validate460.errors);
                      errors = vErrors.length;
                    }
                    var valid1 = _errs4 === errors;
                    if (!valid1) {
                      break;
                    }
                  }
                }
              } else {
                validate459.errors = [{ instancePath: instancePath + "/nodes", keyword: "type", params: { type: "array" }, message: "must be array" }];
                return false;
              }
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.services !== void 0) {
              let data2 = data.services;
              const _errs5 = errors;
              if (errors === _errs5) {
                if (Array.isArray(data2)) {
                  if (data2.length > 100) {
                    validate459.errors = [{ instancePath: instancePath + "/services", keyword: "maxItems", params: { limit: 100 }, message: "must NOT have more than 100 items" }];
                    return false;
                  } else {
                    var valid2 = true;
                    const len1 = data2.length;
                    for (let i1 = 0; i1 < len1; i1++) {
                      const _errs7 = errors;
                      if (!validate472(data2[i1], { instancePath: instancePath + "/services/" + i1, parentData: data2, parentDataProperty: i1, rootData })) {
                        vErrors = vErrors === null ? validate472.errors : vErrors.concat(validate472.errors);
                        errors = vErrors.length;
                      }
                      var valid2 = _errs7 === errors;
                      if (!valid2) {
                        break;
                      }
                    }
                  }
                } else {
                  validate459.errors = [{ instancePath: instancePath + "/services", keyword: "type", params: { type: "array" }, message: "must be array" }];
                  return false;
                }
              }
              var valid0 = _errs5 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.stages !== void 0) {
                let data4 = data.stages;
                const _errs8 = errors;
                if (errors === _errs8) {
                  if (Array.isArray(data4)) {
                    if (data4.length > 30) {
                      validate459.errors = [{ instancePath: instancePath + "/stages", keyword: "maxItems", params: { limit: 30 }, message: "must NOT have more than 30 items" }];
                      return false;
                    } else {
                      var valid3 = true;
                      const len2 = data4.length;
                      for (let i2 = 0; i2 < len2; i2++) {
                        const _errs10 = errors;
                        if (!validate480(data4[i2], { instancePath: instancePath + "/stages/" + i2, parentData: data4, parentDataProperty: i2, rootData })) {
                          vErrors = vErrors === null ? validate480.errors : vErrors.concat(validate480.errors);
                          errors = vErrors.length;
                        }
                        var valid3 = _errs10 === errors;
                        if (!valid3) {
                          break;
                        }
                      }
                    }
                  } else {
                    validate459.errors = [{ instancePath: instancePath + "/stages", keyword: "type", params: { type: "array" }, message: "must be array" }];
                    return false;
                  }
                }
                var valid0 = _errs8 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.groups !== void 0) {
                  let data6 = data.groups;
                  const _errs11 = errors;
                  if (errors === _errs11) {
                    if (Array.isArray(data6)) {
                      if (data6.length > 50) {
                        validate459.errors = [{ instancePath: instancePath + "/groups", keyword: "maxItems", params: { limit: 50 }, message: "must NOT have more than 50 items" }];
                        return false;
                      } else {
                        var valid4 = true;
                        const len3 = data6.length;
                        for (let i3 = 0; i3 < len3; i3++) {
                          const _errs13 = errors;
                          if (!validate488(data6[i3], { instancePath: instancePath + "/groups/" + i3, parentData: data6, parentDataProperty: i3, rootData })) {
                            vErrors = vErrors === null ? validate488.errors : vErrors.concat(validate488.errors);
                            errors = vErrors.length;
                          }
                          var valid4 = _errs13 === errors;
                          if (!valid4) {
                            break;
                          }
                        }
                      }
                    } else {
                      validate459.errors = [{ instancePath: instancePath + "/groups", keyword: "type", params: { type: "array" }, message: "must be array" }];
                      return false;
                    }
                  }
                  var valid0 = _errs11 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.collapsed !== void 0) {
                    let data8 = data.collapsed;
                    const _errs14 = errors;
                    if (typeof data8 !== "boolean") {
                      validate459.errors = [{ instancePath: instancePath + "/collapsed", keyword: "type", params: { type: "boolean" }, message: "must be boolean" }];
                      return false;
                    }
                    if (true !== data8) {
                      validate459.errors = [{ instancePath: instancePath + "/collapsed", keyword: "const", params: { allowedValue: true }, message: "must be equal to constant" }];
                      return false;
                    }
                    var valid0 = _errs14 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.viewport !== void 0) {
                      const _errs16 = errors;
                      if (!validate493(data.viewport, { instancePath: instancePath + "/viewport", parentData: data, parentDataProperty: "viewport", rootData })) {
                        vErrors = vErrors === null ? validate493.errors : vErrors.concat(validate493.errors);
                        errors = vErrors.length;
                      }
                      var valid0 = _errs16 === errors;
                    } else {
                      var valid0 = true;
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate459.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate459.errors = vErrors;
  return errors === 0;
}
var schema125 = { "type": "object", "additionalProperties": false, "required": ["id", "shape", "text"], "properties": { "id": { "$ref": "#/$defs/Id" }, "shape": { "$ref": "#/$defs/AnnotationShape" }, "x": { "$ref": "#/$defs/Coordinate" }, "y": { "$ref": "#/$defs/Coordinate" }, "width": { "type": "integer", "minimum": 8, "maximum": 1e4 }, "height": { "type": "integer", "minimum": 8, "maximum": 1e4 }, "points": { "type": "array", "maxItems": 256, "items": { "$ref": "#/$defs/Point" } }, "start": { "$ref": "#/$defs/ArrowEnd" }, "end": { "$ref": "#/$defs/ArrowEnd" }, "text": { "$ref": "#/$defs/AnnotationText" }, "color": { "$ref": "#/$defs/ColorToken" }, "style": { "$ref": "#/$defs/ShapeStyle" }, "layer": { "$ref": "#/$defs/Layer" }, "groupId": { "$ref": "#/$defs/Id" }, "includeInPlan": { "type": "boolean" }, "linkPageId": { "$ref": "#/$defs/Id" } } };
var schema126 = { "type": "string", "enum": ["rectangle", "ellipse", "diamond", "text", "note", "arrow", "draw"] };
function validate500(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (typeof data !== "string") {
    validate500.errors = [{ instancePath, keyword: "type", params: { type: "string" }, message: "must be string" }];
    return false;
  }
  if (!(data === "rectangle" || data === "ellipse" || data === "diamond" || data === "text" || data === "note" || data === "arrow" || data === "draw")) {
    validate500.errors = [{ instancePath, keyword: "enum", params: { allowedValues: schema126.enum }, message: "must be equal to one of the allowed values" }];
    return false;
  }
  validate500.errors = vErrors;
  return errors === 0;
}
function validate504(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.x === void 0 && (missing0 = "x") || data.y === void 0 && (missing0 = "y")) {
        validate504.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "x" || key0 === "y")) {
            validate504.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.x !== void 0) {
            const _errs2 = errors;
            if (!validate462(data.x, { instancePath: instancePath + "/x", parentData: data, parentDataProperty: "x", rootData })) {
              vErrors = vErrors === null ? validate462.errors : vErrors.concat(validate462.errors);
              errors = vErrors.length;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.y !== void 0) {
              const _errs3 = errors;
              if (!validate462(data.y, { instancePath: instancePath + "/y", parentData: data, parentDataProperty: "y", rootData })) {
                vErrors = vErrors === null ? validate462.errors : vErrors.concat(validate462.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
          }
        }
      }
    } else {
      validate504.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate504.errors = vErrors;
  return errors === 0;
}
var schema128 = { "type": "object", "additionalProperties": false, "required": ["kind", "id"], "properties": { "kind": { "type": "string", "enum": ["component", "shape", "service", "stage", "group"] }, "id": { "$ref": "#/$defs/Id" } } };
function validate508(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.kind === void 0 && (missing0 = "kind") || data.id === void 0 && (missing0 = "id")) {
        validate508.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "kind" || key0 === "id")) {
            validate508.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.kind !== void 0) {
            let data0 = data.kind;
            const _errs2 = errors;
            if (typeof data0 !== "string") {
              validate508.errors = [{ instancePath: instancePath + "/kind", keyword: "type", params: { type: "string" }, message: "must be string" }];
              return false;
            }
            if (!(data0 === "component" || data0 === "shape" || data0 === "service" || data0 === "stage" || data0 === "group")) {
              validate508.errors = [{ instancePath: instancePath + "/kind", keyword: "enum", params: { allowedValues: schema128.properties.kind.enum }, message: "must be equal to one of the allowed values" }];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.id !== void 0) {
              const _errs4 = errors;
              if (!validate53(data.id, { instancePath: instancePath + "/id", parentData: data, parentDataProperty: "id", rootData })) {
                vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs4 === errors;
            } else {
              var valid0 = true;
            }
          }
        }
      }
    } else {
      validate508.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate508.errors = vErrors;
  return errors === 0;
}
function validate512(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (typeof data === "string") {
      if (func2(data) > 1e3) {
        validate512.errors = [{ instancePath, keyword: "maxLength", params: { limit: 1e3 }, message: "must NOT have more than 1000 characters" }];
        return false;
      } else {
        if (!pattern5.test(data)) {
          validate512.errors = [{ instancePath, keyword: "pattern", params: { pattern: "^[^\\u0000-\\u0008\\u000b\\u000c\\u000e-\\u001f\\u007f]*$" }, message: 'must match pattern "^[^\\u0000-\\u0008\\u000b\\u000c\\u000e-\\u001f\\u007f]*$"' }];
          return false;
        }
      }
    } else {
      validate512.errors = [{ instancePath, keyword: "type", params: { type: "string" }, message: "must be string" }];
      return false;
    }
  }
  validate512.errors = vErrors;
  return errors === 0;
}
function validate498(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.id === void 0 && (missing0 = "id") || data.shape === void 0 && (missing0 = "shape") || data.text === void 0 && (missing0 = "text")) {
        validate498.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!func1.call(schema125.properties, key0)) {
            validate498.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.id !== void 0) {
            const _errs2 = errors;
            if (!validate53(data.id, { instancePath: instancePath + "/id", parentData: data, parentDataProperty: "id", rootData })) {
              vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
              errors = vErrors.length;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.shape !== void 0) {
              const _errs3 = errors;
              if (!validate500(data.shape, { instancePath: instancePath + "/shape", parentData: data, parentDataProperty: "shape", rootData })) {
                vErrors = vErrors === null ? validate500.errors : vErrors.concat(validate500.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.x !== void 0) {
                const _errs4 = errors;
                if (!validate462(data.x, { instancePath: instancePath + "/x", parentData: data, parentDataProperty: "x", rootData })) {
                  vErrors = vErrors === null ? validate462.errors : vErrors.concat(validate462.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.y !== void 0) {
                  const _errs5 = errors;
                  if (!validate462(data.y, { instancePath: instancePath + "/y", parentData: data, parentDataProperty: "y", rootData })) {
                    vErrors = vErrors === null ? validate462.errors : vErrors.concat(validate462.errors);
                    errors = vErrors.length;
                  }
                  var valid0 = _errs5 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.width !== void 0) {
                    let data4 = data.width;
                    const _errs6 = errors;
                    if (!(typeof data4 == "number" && (!(data4 % 1) && !isNaN(data4)) && isFinite(data4))) {
                      validate498.errors = [{ instancePath: instancePath + "/width", keyword: "type", params: { type: "integer" }, message: "must be integer" }];
                      return false;
                    }
                    if (errors === _errs6) {
                      if (typeof data4 == "number" && isFinite(data4)) {
                        if (data4 > 1e4 || isNaN(data4)) {
                          validate498.errors = [{ instancePath: instancePath + "/width", keyword: "maximum", params: { comparison: "<=", limit: 1e4 }, message: "must be <= 10000" }];
                          return false;
                        } else {
                          if (data4 < 8 || isNaN(data4)) {
                            validate498.errors = [{ instancePath: instancePath + "/width", keyword: "minimum", params: { comparison: ">=", limit: 8 }, message: "must be >= 8" }];
                            return false;
                          }
                        }
                      }
                    }
                    var valid0 = _errs6 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.height !== void 0) {
                      let data5 = data.height;
                      const _errs8 = errors;
                      if (!(typeof data5 == "number" && (!(data5 % 1) && !isNaN(data5)) && isFinite(data5))) {
                        validate498.errors = [{ instancePath: instancePath + "/height", keyword: "type", params: { type: "integer" }, message: "must be integer" }];
                        return false;
                      }
                      if (errors === _errs8) {
                        if (typeof data5 == "number" && isFinite(data5)) {
                          if (data5 > 1e4 || isNaN(data5)) {
                            validate498.errors = [{ instancePath: instancePath + "/height", keyword: "maximum", params: { comparison: "<=", limit: 1e4 }, message: "must be <= 10000" }];
                            return false;
                          } else {
                            if (data5 < 8 || isNaN(data5)) {
                              validate498.errors = [{ instancePath: instancePath + "/height", keyword: "minimum", params: { comparison: ">=", limit: 8 }, message: "must be >= 8" }];
                              return false;
                            }
                          }
                        }
                      }
                      var valid0 = _errs8 === errors;
                    } else {
                      var valid0 = true;
                    }
                    if (valid0) {
                      if (data.points !== void 0) {
                        let data6 = data.points;
                        const _errs10 = errors;
                        if (errors === _errs10) {
                          if (Array.isArray(data6)) {
                            if (data6.length > 256) {
                              validate498.errors = [{ instancePath: instancePath + "/points", keyword: "maxItems", params: { limit: 256 }, message: "must NOT have more than 256 items" }];
                              return false;
                            } else {
                              var valid1 = true;
                              const len0 = data6.length;
                              for (let i0 = 0; i0 < len0; i0++) {
                                const _errs12 = errors;
                                if (!validate504(data6[i0], { instancePath: instancePath + "/points/" + i0, parentData: data6, parentDataProperty: i0, rootData })) {
                                  vErrors = vErrors === null ? validate504.errors : vErrors.concat(validate504.errors);
                                  errors = vErrors.length;
                                }
                                var valid1 = _errs12 === errors;
                                if (!valid1) {
                                  break;
                                }
                              }
                            }
                          } else {
                            validate498.errors = [{ instancePath: instancePath + "/points", keyword: "type", params: { type: "array" }, message: "must be array" }];
                            return false;
                          }
                        }
                        var valid0 = _errs10 === errors;
                      } else {
                        var valid0 = true;
                      }
                      if (valid0) {
                        if (data.start !== void 0) {
                          const _errs13 = errors;
                          if (!validate508(data.start, { instancePath: instancePath + "/start", parentData: data, parentDataProperty: "start", rootData })) {
                            vErrors = vErrors === null ? validate508.errors : vErrors.concat(validate508.errors);
                            errors = vErrors.length;
                          }
                          var valid0 = _errs13 === errors;
                        } else {
                          var valid0 = true;
                        }
                        if (valid0) {
                          if (data.end !== void 0) {
                            const _errs14 = errors;
                            if (!validate508(data.end, { instancePath: instancePath + "/end", parentData: data, parentDataProperty: "end", rootData })) {
                              vErrors = vErrors === null ? validate508.errors : vErrors.concat(validate508.errors);
                              errors = vErrors.length;
                            }
                            var valid0 = _errs14 === errors;
                          } else {
                            var valid0 = true;
                          }
                          if (valid0) {
                            if (data.text !== void 0) {
                              const _errs15 = errors;
                              if (!validate512(data.text, { instancePath: instancePath + "/text", parentData: data, parentDataProperty: "text", rootData })) {
                                vErrors = vErrors === null ? validate512.errors : vErrors.concat(validate512.errors);
                                errors = vErrors.length;
                              }
                              var valid0 = _errs15 === errors;
                            } else {
                              var valid0 = true;
                            }
                            if (valid0) {
                              if (data.color !== void 0) {
                                const _errs16 = errors;
                                if (!validate76(data.color, { instancePath: instancePath + "/color", parentData: data, parentDataProperty: "color", rootData })) {
                                  vErrors = vErrors === null ? validate76.errors : vErrors.concat(validate76.errors);
                                  errors = vErrors.length;
                                }
                                var valid0 = _errs16 === errors;
                              } else {
                                var valid0 = true;
                              }
                              if (valid0) {
                                if (data.style !== void 0) {
                                  const _errs17 = errors;
                                  if (!validate442(data.style, { instancePath: instancePath + "/style", parentData: data, parentDataProperty: "style", rootData })) {
                                    vErrors = vErrors === null ? validate442.errors : vErrors.concat(validate442.errors);
                                    errors = vErrors.length;
                                  }
                                  var valid0 = _errs17 === errors;
                                } else {
                                  var valid0 = true;
                                }
                                if (valid0) {
                                  if (data.layer !== void 0) {
                                    const _errs18 = errors;
                                    if (!validate469(data.layer, { instancePath: instancePath + "/layer", parentData: data, parentDataProperty: "layer", rootData })) {
                                      vErrors = vErrors === null ? validate469.errors : vErrors.concat(validate469.errors);
                                      errors = vErrors.length;
                                    }
                                    var valid0 = _errs18 === errors;
                                  } else {
                                    var valid0 = true;
                                  }
                                  if (valid0) {
                                    if (data.groupId !== void 0) {
                                      const _errs19 = errors;
                                      if (!validate53(data.groupId, { instancePath: instancePath + "/groupId", parentData: data, parentDataProperty: "groupId", rootData })) {
                                        vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                                        errors = vErrors.length;
                                      }
                                      var valid0 = _errs19 === errors;
                                    } else {
                                      var valid0 = true;
                                    }
                                    if (valid0) {
                                      if (data.includeInPlan !== void 0) {
                                        const _errs20 = errors;
                                        if (typeof data.includeInPlan !== "boolean") {
                                          validate498.errors = [{ instancePath: instancePath + "/includeInPlan", keyword: "type", params: { type: "boolean" }, message: "must be boolean" }];
                                          return false;
                                        }
                                        var valid0 = _errs20 === errors;
                                      } else {
                                        var valid0 = true;
                                      }
                                      if (valid0) {
                                        if (data.linkPageId !== void 0) {
                                          const _errs22 = errors;
                                          if (!validate53(data.linkPageId, { instancePath: instancePath + "/linkPageId", parentData: data, parentDataProperty: "linkPageId", rootData })) {
                                            vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                                            errors = vErrors.length;
                                          }
                                          var valid0 = _errs22 === errors;
                                        } else {
                                          var valid0 = true;
                                        }
                                      }
                                    }
                                  }
                                }
                              }
                            }
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate498.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate498.errors = vErrors;
  return errors === 0;
}
function validate456(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.id === void 0 && (missing0 = "id") || data.name === void 0 && (missing0 = "name") || data.layout === void 0 && (missing0 = "layout") || data.annotations === void 0 && (missing0 = "annotations")) {
        validate456.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "id" || key0 === "name" || key0 === "layout" || key0 === "annotations")) {
            validate456.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.id !== void 0) {
            const _errs2 = errors;
            if (!validate53(data.id, { instancePath: instancePath + "/id", parentData: data, parentDataProperty: "id", rootData })) {
              vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
              errors = vErrors.length;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.name !== void 0) {
              const _errs3 = errors;
              if (!validate55(data.name, { instancePath: instancePath + "/name", parentData: data, parentDataProperty: "name", rootData })) {
                vErrors = vErrors === null ? validate55.errors : vErrors.concat(validate55.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.layout !== void 0) {
                const _errs4 = errors;
                if (!validate459(data.layout, { instancePath: instancePath + "/layout", parentData: data, parentDataProperty: "layout", rootData })) {
                  vErrors = vErrors === null ? validate459.errors : vErrors.concat(validate459.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.annotations !== void 0) {
                  let data3 = data.annotations;
                  const _errs5 = errors;
                  if (errors === _errs5) {
                    if (Array.isArray(data3)) {
                      if (data3.length > 200) {
                        validate456.errors = [{ instancePath: instancePath + "/annotations", keyword: "maxItems", params: { limit: 200 }, message: "must NOT have more than 200 items" }];
                        return false;
                      } else {
                        var valid1 = true;
                        const len0 = data3.length;
                        for (let i0 = 0; i0 < len0; i0++) {
                          const _errs7 = errors;
                          if (!validate498(data3[i0], { instancePath: instancePath + "/annotations/" + i0, parentData: data3, parentDataProperty: i0, rootData })) {
                            vErrors = vErrors === null ? validate498.errors : vErrors.concat(validate498.errors);
                            errors = vErrors.length;
                          }
                          var valid1 = _errs7 === errors;
                          if (!valid1) {
                            break;
                          }
                        }
                      }
                    } else {
                      validate456.errors = [{ instancePath: instancePath + "/annotations", keyword: "type", params: { type: "array" }, message: "must be array" }];
                      return false;
                    }
                  }
                  var valid0 = _errs5 === errors;
                } else {
                  var valid0 = true;
                }
              }
            }
          }
        }
      }
    } else {
      validate456.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate456.errors = vErrors;
  return errors === 0;
}
function validate530(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (typeof data == "number" && isFinite(data)) {
      if (data > 1e5 || isNaN(data)) {
        validate530.errors = [{ instancePath, keyword: "maximum", params: { comparison: "<=", limit: 1e5 }, message: "must be <= 100000" }];
        return false;
      } else {
        if (data < 0 || isNaN(data)) {
          validate530.errors = [{ instancePath, keyword: "minimum", params: { comparison: ">=", limit: 0 }, message: "must be >= 0" }];
          return false;
        }
      }
    } else {
      validate530.errors = [{ instancePath, keyword: "type", params: { type: "number" }, message: "must be number" }];
      return false;
    }
  }
  validate530.errors = vErrors;
  return errors === 0;
}
function validate529(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.type === void 0 && (missing0 = "type") || data.rps === void 0 && (missing0 = "rps")) {
        validate529.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "type" || key0 === "rps")) {
            validate529.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.type !== void 0) {
            const _errs2 = errors;
            if ("constant" !== data.type) {
              validate529.errors = [{ instancePath: instancePath + "/type", keyword: "const", params: { allowedValue: "constant" }, message: "must be equal to constant" }];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.rps !== void 0) {
              const _errs3 = errors;
              if (!validate530(data.rps, { instancePath: instancePath + "/rps", parentData: data, parentDataProperty: "rps", rootData })) {
                vErrors = vErrors === null ? validate530.errors : vErrors.concat(validate530.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
          }
        }
      }
    } else {
      validate529.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate529.errors = vErrors;
  return errors === 0;
}
function validate532(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.type === void 0 && (missing0 = "type") || data.fromRps === void 0 && (missing0 = "fromRps") || data.toRps === void 0 && (missing0 = "toRps")) {
        validate532.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "type" || key0 === "fromRps" || key0 === "toRps")) {
            validate532.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.type !== void 0) {
            const _errs2 = errors;
            if ("ramp" !== data.type) {
              validate532.errors = [{ instancePath: instancePath + "/type", keyword: "const", params: { allowedValue: "ramp" }, message: "must be equal to constant" }];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.fromRps !== void 0) {
              const _errs3 = errors;
              if (!validate530(data.fromRps, { instancePath: instancePath + "/fromRps", parentData: data, parentDataProperty: "fromRps", rootData })) {
                vErrors = vErrors === null ? validate530.errors : vErrors.concat(validate530.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.toRps !== void 0) {
                const _errs4 = errors;
                if (!validate530(data.toRps, { instancePath: instancePath + "/toRps", parentData: data, parentDataProperty: "toRps", rootData })) {
                  vErrors = vErrors === null ? validate530.errors : vErrors.concat(validate530.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
            }
          }
        }
      }
    } else {
      validate532.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate532.errors = vErrors;
  return errors === 0;
}
function validate535(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.type === void 0 && (missing0 = "type") || data.fromRps === void 0 && (missing0 = "fromRps") || data.toRps === void 0 && (missing0 = "toRps") || data.atMs === void 0 && (missing0 = "atMs")) {
        validate535.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "type" || key0 === "fromRps" || key0 === "toRps" || key0 === "atMs")) {
            validate535.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.type !== void 0) {
            const _errs2 = errors;
            if ("step" !== data.type) {
              validate535.errors = [{ instancePath: instancePath + "/type", keyword: "const", params: { allowedValue: "step" }, message: "must be equal to constant" }];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.fromRps !== void 0) {
              const _errs3 = errors;
              if (!validate530(data.fromRps, { instancePath: instancePath + "/fromRps", parentData: data, parentDataProperty: "fromRps", rootData })) {
                vErrors = vErrors === null ? validate530.errors : vErrors.concat(validate530.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.toRps !== void 0) {
                const _errs4 = errors;
                if (!validate530(data.toRps, { instancePath: instancePath + "/toRps", parentData: data, parentDataProperty: "toRps", rootData })) {
                  vErrors = vErrors === null ? validate530.errors : vErrors.concat(validate530.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.atMs !== void 0) {
                  const _errs5 = errors;
                  if (!validate160(data.atMs, { instancePath: instancePath + "/atMs", parentData: data, parentDataProperty: "atMs", rootData })) {
                    vErrors = vErrors === null ? validate160.errors : vErrors.concat(validate160.errors);
                    errors = vErrors.length;
                  }
                  var valid0 = _errs5 === errors;
                } else {
                  var valid0 = true;
                }
              }
            }
          }
        }
      }
    } else {
      validate535.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate535.errors = vErrors;
  return errors === 0;
}
function validate539(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.type === void 0 && (missing0 = "type") || data.baseRps === void 0 && (missing0 = "baseRps") || data.burstRps === void 0 && (missing0 = "burstRps") || data.periodMs === void 0 && (missing0 = "periodMs") || data.burstMs === void 0 && (missing0 = "burstMs")) {
        validate539.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "type" || key0 === "baseRps" || key0 === "burstRps" || key0 === "periodMs" || key0 === "burstMs")) {
            validate539.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.type !== void 0) {
            const _errs2 = errors;
            if ("burst" !== data.type) {
              validate539.errors = [{ instancePath: instancePath + "/type", keyword: "const", params: { allowedValue: "burst" }, message: "must be equal to constant" }];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.baseRps !== void 0) {
              const _errs3 = errors;
              if (!validate530(data.baseRps, { instancePath: instancePath + "/baseRps", parentData: data, parentDataProperty: "baseRps", rootData })) {
                vErrors = vErrors === null ? validate530.errors : vErrors.concat(validate530.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.burstRps !== void 0) {
                const _errs4 = errors;
                if (!validate530(data.burstRps, { instancePath: instancePath + "/burstRps", parentData: data, parentDataProperty: "burstRps", rootData })) {
                  vErrors = vErrors === null ? validate530.errors : vErrors.concat(validate530.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.periodMs !== void 0) {
                  let data3 = data.periodMs;
                  const _errs5 = errors;
                  if (!(typeof data3 == "number" && (!(data3 % 1) && !isNaN(data3)) && isFinite(data3))) {
                    validate539.errors = [{ instancePath: instancePath + "/periodMs", keyword: "type", params: { type: "integer" }, message: "must be integer" }];
                    return false;
                  }
                  if (errors === _errs5) {
                    if (typeof data3 == "number" && isFinite(data3)) {
                      if (data3 > 36e5 || isNaN(data3)) {
                        validate539.errors = [{ instancePath: instancePath + "/periodMs", keyword: "maximum", params: { comparison: "<=", limit: 36e5 }, message: "must be <= 3600000" }];
                        return false;
                      } else {
                        if (data3 < 1 || isNaN(data3)) {
                          validate539.errors = [{ instancePath: instancePath + "/periodMs", keyword: "minimum", params: { comparison: ">=", limit: 1 }, message: "must be >= 1" }];
                          return false;
                        }
                      }
                    }
                  }
                  var valid0 = _errs5 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.burstMs !== void 0) {
                    const _errs7 = errors;
                    if (!validate160(data.burstMs, { instancePath: instancePath + "/burstMs", parentData: data, parentDataProperty: "burstMs", rootData })) {
                      vErrors = vErrors === null ? validate160.errors : vErrors.concat(validate160.errors);
                      errors = vErrors.length;
                    }
                    var valid0 = _errs7 === errors;
                  } else {
                    var valid0 = true;
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate539.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate539.errors = vErrors;
  return errors === 0;
}
function validate543(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.type === void 0 && (missing0 = "type") || data.meanRps === void 0 && (missing0 = "meanRps")) {
        validate543.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "type" || key0 === "meanRps")) {
            validate543.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.type !== void 0) {
            const _errs2 = errors;
            if ("poisson" !== data.type) {
              validate543.errors = [{ instancePath: instancePath + "/type", keyword: "const", params: { allowedValue: "poisson" }, message: "must be equal to constant" }];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.meanRps !== void 0) {
              const _errs3 = errors;
              if (!validate530(data.meanRps, { instancePath: instancePath + "/meanRps", parentData: data, parentDataProperty: "meanRps", rootData })) {
                vErrors = vErrors === null ? validate530.errors : vErrors.concat(validate530.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
          }
        }
      }
    } else {
      validate543.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate543.errors = vErrors;
  return errors === 0;
}
function validate528(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      const tag0 = data.type;
      if (typeof tag0 == "string") {
        if (tag0 === "constant") {
          if (!validate529(data, { instancePath, parentData, parentDataProperty, rootData })) {
            vErrors = vErrors === null ? validate529.errors : vErrors.concat(validate529.errors);
            errors = vErrors.length;
          }
        } else if (tag0 === "ramp") {
          if (!validate532(data, { instancePath, parentData, parentDataProperty, rootData })) {
            vErrors = vErrors === null ? validate532.errors : vErrors.concat(validate532.errors);
            errors = vErrors.length;
          }
        } else if (tag0 === "step") {
          if (!validate535(data, { instancePath, parentData, parentDataProperty, rootData })) {
            vErrors = vErrors === null ? validate535.errors : vErrors.concat(validate535.errors);
            errors = vErrors.length;
          }
        } else if (tag0 === "burst") {
          if (!validate539(data, { instancePath, parentData, parentDataProperty, rootData })) {
            vErrors = vErrors === null ? validate539.errors : vErrors.concat(validate539.errors);
            errors = vErrors.length;
          }
        } else if (tag0 === "poisson") {
          if (!validate543(data, { instancePath, parentData, parentDataProperty, rootData })) {
            vErrors = vErrors === null ? validate543.errors : vErrors.concat(validate543.errors);
            errors = vErrors.length;
          }
        } else {
          validate528.errors = [{ instancePath, keyword: "discriminator", params: { error: "mapping", tag: "type", tagValue: tag0 }, message: 'value of tag "type" must be in oneOf' }];
          return false;
        }
      } else {
        validate528.errors = [{ instancePath, keyword: "discriminator", params: { error: "tag", tag: "type", tagValue: tag0 }, message: 'tag "type" must be string' }];
        return false;
      }
    } else {
      validate528.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate528.errors = vErrors;
  return errors === 0;
}
function validate525(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.id === void 0 && (missing0 = "id") || data.sourceNodeId === void 0 && (missing0 = "sourceNodeId") || data.pattern === void 0 && (missing0 = "pattern")) {
        validate525.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "id" || key0 === "sourceNodeId" || key0 === "pattern")) {
            validate525.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.id !== void 0) {
            const _errs2 = errors;
            if (!validate53(data.id, { instancePath: instancePath + "/id", parentData: data, parentDataProperty: "id", rootData })) {
              vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
              errors = vErrors.length;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.sourceNodeId !== void 0) {
              const _errs3 = errors;
              if (!validate53(data.sourceNodeId, { instancePath: instancePath + "/sourceNodeId", parentData: data, parentDataProperty: "sourceNodeId", rootData })) {
                vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.pattern !== void 0) {
                const _errs4 = errors;
                if (!validate528(data.pattern, { instancePath: instancePath + "/pattern", parentData: data, parentDataProperty: "pattern", rootData })) {
                  vErrors = vErrors === null ? validate528.errors : vErrors.concat(validate528.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
            }
          }
        }
      }
    } else {
      validate525.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate525.errors = vErrors;
  return errors === 0;
}
function validate553(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.type === void 0 && (missing0 = "type") || data.id === void 0 && (missing0 = "id") || data.nodeId === void 0 && (missing0 = "nodeId") || data.startMs === void 0 && (missing0 = "startMs") || data.durationMs === void 0 && (missing0 = "durationMs")) {
        validate553.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "type" || key0 === "id" || key0 === "nodeId" || key0 === "startMs" || key0 === "durationMs")) {
            validate553.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.type !== void 0) {
            const _errs2 = errors;
            if ("crash" !== data.type) {
              validate553.errors = [{ instancePath: instancePath + "/type", keyword: "const", params: { allowedValue: "crash" }, message: "must be equal to constant" }];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.id !== void 0) {
              const _errs3 = errors;
              if (!validate53(data.id, { instancePath: instancePath + "/id", parentData: data, parentDataProperty: "id", rootData })) {
                vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.nodeId !== void 0) {
                const _errs4 = errors;
                if (!validate53(data.nodeId, { instancePath: instancePath + "/nodeId", parentData: data, parentDataProperty: "nodeId", rootData })) {
                  vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.startMs !== void 0) {
                  const _errs5 = errors;
                  if (!validate160(data.startMs, { instancePath: instancePath + "/startMs", parentData: data, parentDataProperty: "startMs", rootData })) {
                    vErrors = vErrors === null ? validate160.errors : vErrors.concat(validate160.errors);
                    errors = vErrors.length;
                  }
                  var valid0 = _errs5 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.durationMs !== void 0) {
                    const _errs6 = errors;
                    if (!validate160(data.durationMs, { instancePath: instancePath + "/durationMs", parentData: data, parentDataProperty: "durationMs", rootData })) {
                      vErrors = vErrors === null ? validate160.errors : vErrors.concat(validate160.errors);
                      errors = vErrors.length;
                    }
                    var valid0 = _errs6 === errors;
                  } else {
                    var valid0 = true;
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate553.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate553.errors = vErrors;
  return errors === 0;
}
function validate560(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      if (Object.keys(data).length > 1) {
        validate560.errors = [{ instancePath, keyword: "maxProperties", params: { limit: 1 }, message: "must NOT have more than 1 properties" }];
        return false;
      } else {
        if (Object.keys(data).length < 1) {
          validate560.errors = [{ instancePath, keyword: "minProperties", params: { limit: 1 }, message: "must NOT have fewer than 1 properties" }];
          return false;
        } else {
          const _errs1 = errors;
          for (const key0 in data) {
            if (!(key0 === "nodeId" || key0 === "edgeId")) {
              validate560.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
              return false;
              break;
            }
          }
          if (_errs1 === errors) {
            if (data.nodeId !== void 0) {
              const _errs2 = errors;
              if (!validate53(data.nodeId, { instancePath: instancePath + "/nodeId", parentData: data, parentDataProperty: "nodeId", rootData })) {
                vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs2 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.edgeId !== void 0) {
                const _errs3 = errors;
                if (!validate53(data.edgeId, { instancePath: instancePath + "/edgeId", parentData: data, parentDataProperty: "edgeId", rootData })) {
                  vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs3 === errors;
              } else {
                var valid0 = true;
              }
            }
          }
        }
      }
    } else {
      validate560.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate560.errors = vErrors;
  return errors === 0;
}
function validate558(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.type === void 0 && (missing0 = "type") || data.id === void 0 && (missing0 = "id") || data.target === void 0 && (missing0 = "target") || data.startMs === void 0 && (missing0 = "startMs") || data.durationMs === void 0 && (missing0 = "durationMs") || data.addedUs === void 0 && (missing0 = "addedUs")) {
        validate558.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "type" || key0 === "id" || key0 === "target" || key0 === "startMs" || key0 === "durationMs" || key0 === "addedUs")) {
            validate558.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.type !== void 0) {
            const _errs2 = errors;
            if ("latency" !== data.type) {
              validate558.errors = [{ instancePath: instancePath + "/type", keyword: "const", params: { allowedValue: "latency" }, message: "must be equal to constant" }];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.id !== void 0) {
              const _errs3 = errors;
              if (!validate53(data.id, { instancePath: instancePath + "/id", parentData: data, parentDataProperty: "id", rootData })) {
                vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.target !== void 0) {
                const _errs4 = errors;
                if (!validate560(data.target, { instancePath: instancePath + "/target", parentData: data, parentDataProperty: "target", rootData })) {
                  vErrors = vErrors === null ? validate560.errors : vErrors.concat(validate560.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.startMs !== void 0) {
                  const _errs5 = errors;
                  if (!validate160(data.startMs, { instancePath: instancePath + "/startMs", parentData: data, parentDataProperty: "startMs", rootData })) {
                    vErrors = vErrors === null ? validate160.errors : vErrors.concat(validate160.errors);
                    errors = vErrors.length;
                  }
                  var valid0 = _errs5 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.durationMs !== void 0) {
                    const _errs6 = errors;
                    if (!validate160(data.durationMs, { instancePath: instancePath + "/durationMs", parentData: data, parentDataProperty: "durationMs", rootData })) {
                      vErrors = vErrors === null ? validate160.errors : vErrors.concat(validate160.errors);
                      errors = vErrors.length;
                    }
                    var valid0 = _errs6 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.addedUs !== void 0) {
                      const _errs7 = errors;
                      if (!validate103(data.addedUs, { instancePath: instancePath + "/addedUs", parentData: data, parentDataProperty: "addedUs", rootData })) {
                        vErrors = vErrors === null ? validate103.errors : vErrors.concat(validate103.errors);
                        errors = vErrors.length;
                      }
                      var valid0 = _errs7 === errors;
                    } else {
                      var valid0 = true;
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate558.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate558.errors = vErrors;
  return errors === 0;
}
function validate567(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.type === void 0 && (missing0 = "type") || data.id === void 0 && (missing0 = "id") || data.target === void 0 && (missing0 = "target") || data.startMs === void 0 && (missing0 = "startMs") || data.durationMs === void 0 && (missing0 = "durationMs") || data.probability === void 0 && (missing0 = "probability")) {
        validate567.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "type" || key0 === "id" || key0 === "target" || key0 === "startMs" || key0 === "durationMs" || key0 === "probability")) {
            validate567.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.type !== void 0) {
            const _errs2 = errors;
            if ("errorRate" !== data.type) {
              validate567.errors = [{ instancePath: instancePath + "/type", keyword: "const", params: { allowedValue: "errorRate" }, message: "must be equal to constant" }];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.id !== void 0) {
              const _errs3 = errors;
              if (!validate53(data.id, { instancePath: instancePath + "/id", parentData: data, parentDataProperty: "id", rootData })) {
                vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.target !== void 0) {
                const _errs4 = errors;
                if (!validate560(data.target, { instancePath: instancePath + "/target", parentData: data, parentDataProperty: "target", rootData })) {
                  vErrors = vErrors === null ? validate560.errors : vErrors.concat(validate560.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.startMs !== void 0) {
                  const _errs5 = errors;
                  if (!validate160(data.startMs, { instancePath: instancePath + "/startMs", parentData: data, parentDataProperty: "startMs", rootData })) {
                    vErrors = vErrors === null ? validate160.errors : vErrors.concat(validate160.errors);
                    errors = vErrors.length;
                  }
                  var valid0 = _errs5 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.durationMs !== void 0) {
                    const _errs6 = errors;
                    if (!validate160(data.durationMs, { instancePath: instancePath + "/durationMs", parentData: data, parentDataProperty: "durationMs", rootData })) {
                      vErrors = vErrors === null ? validate160.errors : vErrors.concat(validate160.errors);
                      errors = vErrors.length;
                    }
                    var valid0 = _errs6 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.probability !== void 0) {
                      const _errs7 = errors;
                      if (!validate165(data.probability, { instancePath: instancePath + "/probability", parentData: data, parentDataProperty: "probability", rootData })) {
                        vErrors = vErrors === null ? validate165.errors : vErrors.concat(validate165.errors);
                        errors = vErrors.length;
                      }
                      var valid0 = _errs7 === errors;
                    } else {
                      var valid0 = true;
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate567.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate567.errors = vErrors;
  return errors === 0;
}
function validate573(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.type === void 0 && (missing0 = "type") || data.id === void 0 && (missing0 = "id") || data.edgeId === void 0 && (missing0 = "edgeId") || data.startMs === void 0 && (missing0 = "startMs") || data.durationMs === void 0 && (missing0 = "durationMs")) {
        validate573.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "type" || key0 === "id" || key0 === "edgeId" || key0 === "startMs" || key0 === "durationMs")) {
            validate573.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.type !== void 0) {
            const _errs2 = errors;
            if ("partition" !== data.type) {
              validate573.errors = [{ instancePath: instancePath + "/type", keyword: "const", params: { allowedValue: "partition" }, message: "must be equal to constant" }];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.id !== void 0) {
              const _errs3 = errors;
              if (!validate53(data.id, { instancePath: instancePath + "/id", parentData: data, parentDataProperty: "id", rootData })) {
                vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.edgeId !== void 0) {
                const _errs4 = errors;
                if (!validate53(data.edgeId, { instancePath: instancePath + "/edgeId", parentData: data, parentDataProperty: "edgeId", rootData })) {
                  vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.startMs !== void 0) {
                  const _errs5 = errors;
                  if (!validate160(data.startMs, { instancePath: instancePath + "/startMs", parentData: data, parentDataProperty: "startMs", rootData })) {
                    vErrors = vErrors === null ? validate160.errors : vErrors.concat(validate160.errors);
                    errors = vErrors.length;
                  }
                  var valid0 = _errs5 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.durationMs !== void 0) {
                    const _errs6 = errors;
                    if (!validate160(data.durationMs, { instancePath: instancePath + "/durationMs", parentData: data, parentDataProperty: "durationMs", rootData })) {
                      vErrors = vErrors === null ? validate160.errors : vErrors.concat(validate160.errors);
                      errors = vErrors.length;
                    }
                    var valid0 = _errs6 === errors;
                  } else {
                    var valid0 = true;
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate573.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate573.errors = vErrors;
  return errors === 0;
}
function validate578(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.type === void 0 && (missing0 = "type") || data.id === void 0 && (missing0 = "id") || data.nodeId === void 0 && (missing0 = "nodeId") || data.startMs === void 0 && (missing0 = "startMs") || data.durationMs === void 0 && (missing0 = "durationMs") || data.addedUs === void 0 && (missing0 = "addedUs")) {
        validate578.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "type" || key0 === "id" || key0 === "nodeId" || key0 === "startMs" || key0 === "durationMs" || key0 === "addedUs")) {
            validate578.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.type !== void 0) {
            const _errs2 = errors;
            if ("brokerDelay" !== data.type) {
              validate578.errors = [{ instancePath: instancePath + "/type", keyword: "const", params: { allowedValue: "brokerDelay" }, message: "must be equal to constant" }];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.id !== void 0) {
              const _errs3 = errors;
              if (!validate53(data.id, { instancePath: instancePath + "/id", parentData: data, parentDataProperty: "id", rootData })) {
                vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.nodeId !== void 0) {
                const _errs4 = errors;
                if (!validate53(data.nodeId, { instancePath: instancePath + "/nodeId", parentData: data, parentDataProperty: "nodeId", rootData })) {
                  vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.startMs !== void 0) {
                  const _errs5 = errors;
                  if (!validate160(data.startMs, { instancePath: instancePath + "/startMs", parentData: data, parentDataProperty: "startMs", rootData })) {
                    vErrors = vErrors === null ? validate160.errors : vErrors.concat(validate160.errors);
                    errors = vErrors.length;
                  }
                  var valid0 = _errs5 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.durationMs !== void 0) {
                    const _errs6 = errors;
                    if (!validate160(data.durationMs, { instancePath: instancePath + "/durationMs", parentData: data, parentDataProperty: "durationMs", rootData })) {
                      vErrors = vErrors === null ? validate160.errors : vErrors.concat(validate160.errors);
                      errors = vErrors.length;
                    }
                    var valid0 = _errs6 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.addedUs !== void 0) {
                      const _errs7 = errors;
                      if (!validate103(data.addedUs, { instancePath: instancePath + "/addedUs", parentData: data, parentDataProperty: "addedUs", rootData })) {
                        vErrors = vErrors === null ? validate103.errors : vErrors.concat(validate103.errors);
                        errors = vErrors.length;
                      }
                      var valid0 = _errs7 === errors;
                    } else {
                      var valid0 = true;
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate578.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate578.errors = vErrors;
  return errors === 0;
}
function validate584(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.type === void 0 && (missing0 = "type") || data.id === void 0 && (missing0 = "id") || data.nodeId === void 0 && (missing0 = "nodeId") || data.startMs === void 0 && (missing0 = "startMs") || data.durationMs === void 0 && (missing0 = "durationMs") || data.factor === void 0 && (missing0 = "factor")) {
        validate584.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "type" || key0 === "id" || key0 === "nodeId" || key0 === "startMs" || key0 === "durationMs" || key0 === "factor")) {
            validate584.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.type !== void 0) {
            const _errs2 = errors;
            if ("dbSlowdown" !== data.type) {
              validate584.errors = [{ instancePath: instancePath + "/type", keyword: "const", params: { allowedValue: "dbSlowdown" }, message: "must be equal to constant" }];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.id !== void 0) {
              const _errs3 = errors;
              if (!validate53(data.id, { instancePath: instancePath + "/id", parentData: data, parentDataProperty: "id", rootData })) {
                vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.nodeId !== void 0) {
                const _errs4 = errors;
                if (!validate53(data.nodeId, { instancePath: instancePath + "/nodeId", parentData: data, parentDataProperty: "nodeId", rootData })) {
                  vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.startMs !== void 0) {
                  const _errs5 = errors;
                  if (!validate160(data.startMs, { instancePath: instancePath + "/startMs", parentData: data, parentDataProperty: "startMs", rootData })) {
                    vErrors = vErrors === null ? validate160.errors : vErrors.concat(validate160.errors);
                    errors = vErrors.length;
                  }
                  var valid0 = _errs5 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.durationMs !== void 0) {
                    const _errs6 = errors;
                    if (!validate160(data.durationMs, { instancePath: instancePath + "/durationMs", parentData: data, parentDataProperty: "durationMs", rootData })) {
                      vErrors = vErrors === null ? validate160.errors : vErrors.concat(validate160.errors);
                      errors = vErrors.length;
                    }
                    var valid0 = _errs6 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.factor !== void 0) {
                      let data5 = data.factor;
                      const _errs7 = errors;
                      if (errors === _errs7) {
                        if (typeof data5 == "number" && isFinite(data5)) {
                          if (data5 > 100 || isNaN(data5)) {
                            validate584.errors = [{ instancePath: instancePath + "/factor", keyword: "maximum", params: { comparison: "<=", limit: 100 }, message: "must be <= 100" }];
                            return false;
                          } else {
                            if (data5 < 1 || isNaN(data5)) {
                              validate584.errors = [{ instancePath: instancePath + "/factor", keyword: "minimum", params: { comparison: ">=", limit: 1 }, message: "must be >= 1" }];
                              return false;
                            }
                          }
                        } else {
                          validate584.errors = [{ instancePath: instancePath + "/factor", keyword: "type", params: { type: "number" }, message: "must be number" }];
                          return false;
                        }
                      }
                      var valid0 = _errs7 === errors;
                    } else {
                      var valid0 = true;
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate584.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate584.errors = vErrors;
  return errors === 0;
}
function validate552(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      const tag0 = data.type;
      if (typeof tag0 == "string") {
        if (tag0 === "crash") {
          if (!validate553(data, { instancePath, parentData, parentDataProperty, rootData })) {
            vErrors = vErrors === null ? validate553.errors : vErrors.concat(validate553.errors);
            errors = vErrors.length;
          }
        } else if (tag0 === "latency") {
          if (!validate558(data, { instancePath, parentData, parentDataProperty, rootData })) {
            vErrors = vErrors === null ? validate558.errors : vErrors.concat(validate558.errors);
            errors = vErrors.length;
          }
        } else if (tag0 === "errorRate") {
          if (!validate567(data, { instancePath, parentData, parentDataProperty, rootData })) {
            vErrors = vErrors === null ? validate567.errors : vErrors.concat(validate567.errors);
            errors = vErrors.length;
          }
        } else if (tag0 === "partition") {
          if (!validate573(data, { instancePath, parentData, parentDataProperty, rootData })) {
            vErrors = vErrors === null ? validate573.errors : vErrors.concat(validate573.errors);
            errors = vErrors.length;
          }
        } else if (tag0 === "brokerDelay") {
          if (!validate578(data, { instancePath, parentData, parentDataProperty, rootData })) {
            vErrors = vErrors === null ? validate578.errors : vErrors.concat(validate578.errors);
            errors = vErrors.length;
          }
        } else if (tag0 === "dbSlowdown") {
          if (!validate584(data, { instancePath, parentData, parentDataProperty, rootData })) {
            vErrors = vErrors === null ? validate584.errors : vErrors.concat(validate584.errors);
            errors = vErrors.length;
          }
        } else {
          validate552.errors = [{ instancePath, keyword: "discriminator", params: { error: "mapping", tag: "type", tagValue: tag0 }, message: 'value of tag "type" must be in oneOf' }];
          return false;
        }
      } else {
        validate552.errors = [{ instancePath, keyword: "discriminator", params: { error: "tag", tag: "type", tagValue: tag0 }, message: 'tag "type" must be string' }];
        return false;
      }
    } else {
      validate552.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate552.errors = vErrors;
  return errors === 0;
}
function validate522(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.id === void 0 && (missing0 = "id") || data.name === void 0 && (missing0 = "name") || data.seed === void 0 && (missing0 = "seed") || data.durationMs === void 0 && (missing0 = "durationMs") || data.traffic === void 0 && (missing0 = "traffic") || data.faults === void 0 && (missing0 = "faults")) {
        validate522.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "id" || key0 === "name" || key0 === "seed" || key0 === "durationMs" || key0 === "traffic" || key0 === "faults")) {
            validate522.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.id !== void 0) {
            const _errs2 = errors;
            if (!validate53(data.id, { instancePath: instancePath + "/id", parentData: data, parentDataProperty: "id", rootData })) {
              vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
              errors = vErrors.length;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.name !== void 0) {
              const _errs3 = errors;
              if (!validate55(data.name, { instancePath: instancePath + "/name", parentData: data, parentDataProperty: "name", rootData })) {
                vErrors = vErrors === null ? validate55.errors : vErrors.concat(validate55.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.seed !== void 0) {
                let data2 = data.seed;
                const _errs4 = errors;
                if (!(typeof data2 == "number" && (!(data2 % 1) && !isNaN(data2)) && isFinite(data2))) {
                  validate522.errors = [{ instancePath: instancePath + "/seed", keyword: "type", params: { type: "integer" }, message: "must be integer" }];
                  return false;
                }
                if (errors === _errs4) {
                  if (typeof data2 == "number" && isFinite(data2)) {
                    if (data2 > 4294967295 || isNaN(data2)) {
                      validate522.errors = [{ instancePath: instancePath + "/seed", keyword: "maximum", params: { comparison: "<=", limit: 4294967295 }, message: "must be <= 4294967295" }];
                      return false;
                    } else {
                      if (data2 < 0 || isNaN(data2)) {
                        validate522.errors = [{ instancePath: instancePath + "/seed", keyword: "minimum", params: { comparison: ">=", limit: 0 }, message: "must be >= 0" }];
                        return false;
                      }
                    }
                  }
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.durationMs !== void 0) {
                  let data3 = data.durationMs;
                  const _errs6 = errors;
                  if (!(typeof data3 == "number" && (!(data3 % 1) && !isNaN(data3)) && isFinite(data3))) {
                    validate522.errors = [{ instancePath: instancePath + "/durationMs", keyword: "type", params: { type: "integer" }, message: "must be integer" }];
                    return false;
                  }
                  if (errors === _errs6) {
                    if (typeof data3 == "number" && isFinite(data3)) {
                      if (data3 > 36e5 || isNaN(data3)) {
                        validate522.errors = [{ instancePath: instancePath + "/durationMs", keyword: "maximum", params: { comparison: "<=", limit: 36e5 }, message: "must be <= 3600000" }];
                        return false;
                      } else {
                        if (data3 < 1e3 || isNaN(data3)) {
                          validate522.errors = [{ instancePath: instancePath + "/durationMs", keyword: "minimum", params: { comparison: ">=", limit: 1e3 }, message: "must be >= 1000" }];
                          return false;
                        }
                      }
                    }
                  }
                  var valid0 = _errs6 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.traffic !== void 0) {
                    let data4 = data.traffic;
                    const _errs8 = errors;
                    if (errors === _errs8) {
                      if (Array.isArray(data4)) {
                        if (data4.length > 16) {
                          validate522.errors = [{ instancePath: instancePath + "/traffic", keyword: "maxItems", params: { limit: 16 }, message: "must NOT have more than 16 items" }];
                          return false;
                        } else {
                          var valid1 = true;
                          const len0 = data4.length;
                          for (let i0 = 0; i0 < len0; i0++) {
                            const _errs10 = errors;
                            if (!validate525(data4[i0], { instancePath: instancePath + "/traffic/" + i0, parentData: data4, parentDataProperty: i0, rootData })) {
                              vErrors = vErrors === null ? validate525.errors : vErrors.concat(validate525.errors);
                              errors = vErrors.length;
                            }
                            var valid1 = _errs10 === errors;
                            if (!valid1) {
                              break;
                            }
                          }
                        }
                      } else {
                        validate522.errors = [{ instancePath: instancePath + "/traffic", keyword: "type", params: { type: "array" }, message: "must be array" }];
                        return false;
                      }
                    }
                    var valid0 = _errs8 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.faults !== void 0) {
                      let data6 = data.faults;
                      const _errs11 = errors;
                      if (errors === _errs11) {
                        if (Array.isArray(data6)) {
                          if (data6.length > 64) {
                            validate522.errors = [{ instancePath: instancePath + "/faults", keyword: "maxItems", params: { limit: 64 }, message: "must NOT have more than 64 items" }];
                            return false;
                          } else {
                            var valid2 = true;
                            const len1 = data6.length;
                            for (let i1 = 0; i1 < len1; i1++) {
                              const _errs13 = errors;
                              if (!validate552(data6[i1], { instancePath: instancePath + "/faults/" + i1, parentData: data6, parentDataProperty: i1, rootData })) {
                                vErrors = vErrors === null ? validate552.errors : vErrors.concat(validate552.errors);
                                errors = vErrors.length;
                              }
                              var valid2 = _errs13 === errors;
                              if (!valid2) {
                                break;
                              }
                            }
                          }
                        } else {
                          validate522.errors = [{ instancePath: instancePath + "/faults", keyword: "type", params: { type: "array" }, message: "must be array" }];
                          return false;
                        }
                      }
                      var valid0 = _errs11 === errors;
                    } else {
                      var valid0 = true;
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate522.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate522.errors = vErrors;
  return errors === 0;
}
function validate521(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.scenarios === void 0 && (missing0 = "scenarios")) {
        validate521.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "scenarios" || key0 === "activeScenarioId")) {
            validate521.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.scenarios !== void 0) {
            let data0 = data.scenarios;
            const _errs2 = errors;
            if (errors === _errs2) {
              if (Array.isArray(data0)) {
                if (data0.length > 20) {
                  validate521.errors = [{ instancePath: instancePath + "/scenarios", keyword: "maxItems", params: { limit: 20 }, message: "must NOT have more than 20 items" }];
                  return false;
                } else {
                  var valid1 = true;
                  const len0 = data0.length;
                  for (let i0 = 0; i0 < len0; i0++) {
                    const _errs4 = errors;
                    if (!validate522(data0[i0], { instancePath: instancePath + "/scenarios/" + i0, parentData: data0, parentDataProperty: i0, rootData })) {
                      vErrors = vErrors === null ? validate522.errors : vErrors.concat(validate522.errors);
                      errors = vErrors.length;
                    }
                    var valid1 = _errs4 === errors;
                    if (!valid1) {
                      break;
                    }
                  }
                }
              } else {
                validate521.errors = [{ instancePath: instancePath + "/scenarios", keyword: "type", params: { type: "array" }, message: "must be array" }];
                return false;
              }
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.activeScenarioId !== void 0) {
              const _errs5 = errors;
              if (!validate53(data.activeScenarioId, { instancePath: instancePath + "/activeScenarioId", parentData: data, parentDataProperty: "activeScenarioId", rootData })) {
                vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs5 === errors;
            } else {
              var valid0 = true;
            }
          }
        }
      }
    } else {
      validate521.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate521.errors = vErrors;
  return errors === 0;
}
function validate603(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (typeof data === "string") {
      if (func2(data) > 64) {
        validate603.errors = [{ instancePath, keyword: "maxLength", params: { limit: 64 }, message: "must NOT have more than 64 characters" }];
        return false;
      } else {
        if (!pattern11.test(data)) {
          validate603.errors = [{ instancePath, keyword: "pattern", params: { pattern: "^[a-z][a-z0-9]*([.-][a-z0-9]+)*$" }, message: 'must match pattern "^[a-z][a-z0-9]*([.-][a-z0-9]+)*$"' }];
          return false;
        }
      }
    } else {
      validate603.errors = [{ instancePath, keyword: "type", params: { type: "string" }, message: "must be string" }];
      return false;
    }
  }
  validate603.errors = vErrors;
  return errors === 0;
}
function validate602(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.category === void 0 && (missing0 = "category") || data.option === void 0 && (missing0 = "option")) {
        validate602.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "category" || key0 === "option")) {
            validate602.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.category !== void 0) {
            const _errs2 = errors;
            if (!validate603(data.category, { instancePath: instancePath + "/category", parentData: data, parentDataProperty: "category", rootData })) {
              vErrors = vErrors === null ? validate603.errors : vErrors.concat(validate603.errors);
              errors = vErrors.length;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.option !== void 0) {
              const _errs3 = errors;
              if (!validate603(data.option, { instancePath: instancePath + "/option", parentData: data, parentDataProperty: "option", rootData })) {
                vErrors = vErrors === null ? validate603.errors : vErrors.concat(validate603.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
          }
        }
      }
    } else {
      validate602.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate602.errors = vErrors;
  return errors === 0;
}
var pattern16 = new RegExp("^[A-Za-z0-9_][A-Za-z0-9_.-]*$", "u");
function validate607(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.packageId === void 0 && (missing0 = "packageId") || data.version === void 0 && (missing0 = "version")) {
        validate607.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "packageId" || key0 === "version")) {
            validate607.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.packageId !== void 0) {
            let data0 = data.packageId;
            const _errs2 = errors;
            if (errors === _errs2) {
              if (typeof data0 === "string") {
                if (func2(data0) > 100) {
                  validate607.errors = [{ instancePath: instancePath + "/packageId", keyword: "maxLength", params: { limit: 100 }, message: "must NOT have more than 100 characters" }];
                  return false;
                } else {
                  if (!pattern16.test(data0)) {
                    validate607.errors = [{ instancePath: instancePath + "/packageId", keyword: "pattern", params: { pattern: "^[A-Za-z0-9_][A-Za-z0-9_.-]*$" }, message: 'must match pattern "^[A-Za-z0-9_][A-Za-z0-9_.-]*$"' }];
                    return false;
                  }
                }
              } else {
                validate607.errors = [{ instancePath: instancePath + "/packageId", keyword: "type", params: { type: "string" }, message: "must be string" }];
                return false;
              }
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.version !== void 0) {
              const _errs4 = errors;
              if (!validate65(data.version, { instancePath: instancePath + "/version", parentData: data, parentDataProperty: "version", rootData })) {
                vErrors = vErrors === null ? validate65.errors : vErrors.concat(validate65.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs4 === errors;
            } else {
              var valid0 = true;
            }
          }
        }
      }
    } else {
      validate607.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate607.errors = vErrors;
  return errors === 0;
}
function validate610(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.tests === void 0 && (missing0 = "tests") || data.openTelemetry === void 0 && (missing0 = "openTelemetry") || data.ci === void 0 && (missing0 = "ci") || data.devContainer === void 0 && (missing0 = "devContainer") || data.docs === void 0 && (missing0 = "docs") || data.sampleSeed === void 0 && (missing0 = "sampleSeed")) {
        validate610.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "tests" || key0 === "openTelemetry" || key0 === "ci" || key0 === "devContainer" || key0 === "docs" || key0 === "sampleSeed")) {
            validate610.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.tests !== void 0) {
            const _errs2 = errors;
            if (typeof data.tests !== "boolean") {
              validate610.errors = [{ instancePath: instancePath + "/tests", keyword: "type", params: { type: "boolean" }, message: "must be boolean" }];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.openTelemetry !== void 0) {
              const _errs4 = errors;
              if (typeof data.openTelemetry !== "boolean") {
                validate610.errors = [{ instancePath: instancePath + "/openTelemetry", keyword: "type", params: { type: "boolean" }, message: "must be boolean" }];
                return false;
              }
              var valid0 = _errs4 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.ci !== void 0) {
                const _errs6 = errors;
                if (typeof data.ci !== "boolean") {
                  validate610.errors = [{ instancePath: instancePath + "/ci", keyword: "type", params: { type: "boolean" }, message: "must be boolean" }];
                  return false;
                }
                var valid0 = _errs6 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.devContainer !== void 0) {
                  const _errs8 = errors;
                  if (typeof data.devContainer !== "boolean") {
                    validate610.errors = [{ instancePath: instancePath + "/devContainer", keyword: "type", params: { type: "boolean" }, message: "must be boolean" }];
                    return false;
                  }
                  var valid0 = _errs8 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.docs !== void 0) {
                    const _errs10 = errors;
                    if (typeof data.docs !== "boolean") {
                      validate610.errors = [{ instancePath: instancePath + "/docs", keyword: "type", params: { type: "boolean" }, message: "must be boolean" }];
                      return false;
                    }
                    var valid0 = _errs10 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.sampleSeed !== void 0) {
                      const _errs12 = errors;
                      if (typeof data.sampleSeed !== "boolean") {
                        validate610.errors = [{ instancePath: instancePath + "/sampleSeed", keyword: "type", params: { type: "boolean" }, message: "must be boolean" }];
                        return false;
                      }
                      var valid0 = _errs12 === errors;
                    } else {
                      var valid0 = true;
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate610.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate610.errors = vErrors;
  return errors === 0;
}
function validate601(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.ecosystem === void 0 && (missing0 = "ecosystem") || data.options === void 0 && (missing0 = "options") || data.packageVersions === void 0 && (missing0 = "packageVersions") || data.include === void 0 && (missing0 = "include")) {
        validate601.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "ecosystem" || key0 === "options" || key0 === "packageVersions" || key0 === "include")) {
            validate601.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.ecosystem !== void 0) {
            const _errs2 = errors;
            if ("dotnet" !== data.ecosystem) {
              validate601.errors = [{ instancePath: instancePath + "/ecosystem", keyword: "const", params: { allowedValue: "dotnet" }, message: "must be equal to constant" }];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.options !== void 0) {
              let data1 = data.options;
              const _errs3 = errors;
              if (errors === _errs3) {
                if (Array.isArray(data1)) {
                  if (data1.length > 64) {
                    validate601.errors = [{ instancePath: instancePath + "/options", keyword: "maxItems", params: { limit: 64 }, message: "must NOT have more than 64 items" }];
                    return false;
                  } else {
                    var valid1 = true;
                    const len0 = data1.length;
                    for (let i0 = 0; i0 < len0; i0++) {
                      const _errs5 = errors;
                      if (!validate602(data1[i0], { instancePath: instancePath + "/options/" + i0, parentData: data1, parentDataProperty: i0, rootData })) {
                        vErrors = vErrors === null ? validate602.errors : vErrors.concat(validate602.errors);
                        errors = vErrors.length;
                      }
                      var valid1 = _errs5 === errors;
                      if (!valid1) {
                        break;
                      }
                    }
                  }
                } else {
                  validate601.errors = [{ instancePath: instancePath + "/options", keyword: "type", params: { type: "array" }, message: "must be array" }];
                  return false;
                }
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.packageVersions !== void 0) {
                let data3 = data.packageVersions;
                const _errs6 = errors;
                if (errors === _errs6) {
                  if (Array.isArray(data3)) {
                    if (data3.length > 200) {
                      validate601.errors = [{ instancePath: instancePath + "/packageVersions", keyword: "maxItems", params: { limit: 200 }, message: "must NOT have more than 200 items" }];
                      return false;
                    } else {
                      var valid2 = true;
                      const len1 = data3.length;
                      for (let i1 = 0; i1 < len1; i1++) {
                        const _errs8 = errors;
                        if (!validate607(data3[i1], { instancePath: instancePath + "/packageVersions/" + i1, parentData: data3, parentDataProperty: i1, rootData })) {
                          vErrors = vErrors === null ? validate607.errors : vErrors.concat(validate607.errors);
                          errors = vErrors.length;
                        }
                        var valid2 = _errs8 === errors;
                        if (!valid2) {
                          break;
                        }
                      }
                    }
                  } else {
                    validate601.errors = [{ instancePath: instancePath + "/packageVersions", keyword: "type", params: { type: "array" }, message: "must be array" }];
                    return false;
                  }
                }
                var valid0 = _errs6 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.include !== void 0) {
                  const _errs9 = errors;
                  if (!validate610(data.include, { instancePath: instancePath + "/include", parentData: data, parentDataProperty: "include", rootData })) {
                    vErrors = vErrors === null ? validate610.errors : vErrors.concat(validate610.errors);
                    errors = vErrors.length;
                  }
                  var valid0 = _errs9 === errors;
                } else {
                  var valid0 = true;
                }
              }
            }
          }
        }
      }
    } else {
      validate601.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate601.errors = vErrors;
  return errors === 0;
}
function validate613(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.nodeId === void 0 && (missing0 = "nodeId") || data.options === void 0 && (missing0 = "options") || data.packageVersions === void 0 && (missing0 = "packageVersions")) {
        validate613.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "nodeId" || key0 === "options" || key0 === "packageVersions")) {
            validate613.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.nodeId !== void 0) {
            const _errs2 = errors;
            if (!validate53(data.nodeId, { instancePath: instancePath + "/nodeId", parentData: data, parentDataProperty: "nodeId", rootData })) {
              vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
              errors = vErrors.length;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.options !== void 0) {
              let data1 = data.options;
              const _errs3 = errors;
              if (errors === _errs3) {
                if (Array.isArray(data1)) {
                  if (data1.length > 64) {
                    validate613.errors = [{ instancePath: instancePath + "/options", keyword: "maxItems", params: { limit: 64 }, message: "must NOT have more than 64 items" }];
                    return false;
                  } else {
                    var valid1 = true;
                    const len0 = data1.length;
                    for (let i0 = 0; i0 < len0; i0++) {
                      const _errs5 = errors;
                      if (!validate602(data1[i0], { instancePath: instancePath + "/options/" + i0, parentData: data1, parentDataProperty: i0, rootData })) {
                        vErrors = vErrors === null ? validate602.errors : vErrors.concat(validate602.errors);
                        errors = vErrors.length;
                      }
                      var valid1 = _errs5 === errors;
                      if (!valid1) {
                        break;
                      }
                    }
                  }
                } else {
                  validate613.errors = [{ instancePath: instancePath + "/options", keyword: "type", params: { type: "array" }, message: "must be array" }];
                  return false;
                }
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.packageVersions !== void 0) {
                let data3 = data.packageVersions;
                const _errs6 = errors;
                if (errors === _errs6) {
                  if (Array.isArray(data3)) {
                    if (data3.length > 200) {
                      validate613.errors = [{ instancePath: instancePath + "/packageVersions", keyword: "maxItems", params: { limit: 200 }, message: "must NOT have more than 200 items" }];
                      return false;
                    } else {
                      var valid2 = true;
                      const len1 = data3.length;
                      for (let i1 = 0; i1 < len1; i1++) {
                        const _errs8 = errors;
                        if (!validate607(data3[i1], { instancePath: instancePath + "/packageVersions/" + i1, parentData: data3, parentDataProperty: i1, rootData })) {
                          vErrors = vErrors === null ? validate607.errors : vErrors.concat(validate607.errors);
                          errors = vErrors.length;
                        }
                        var valid2 = _errs8 === errors;
                        if (!valid2) {
                          break;
                        }
                      }
                    }
                  } else {
                    validate613.errors = [{ instancePath: instancePath + "/packageVersions", keyword: "type", params: { type: "array" }, message: "must be array" }];
                    return false;
                  }
                }
                var valid0 = _errs6 === errors;
              } else {
                var valid0 = true;
              }
            }
          }
        }
      }
    } else {
      validate613.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate613.errors = vErrors;
  return errors === 0;
}
var schema155 = { "type": "object", "additionalProperties": false, "required": ["target", "environment", "mapping", "iac", "pipeline"], "properties": { "target": { "type": "string", "enum": ["local", "azure", "aws", "gcp"] }, "region": { "type": "string", "maxLength": 64, "pattern": "^[a-z0-9][a-z0-9-]*$" }, "environment": { "type": "string", "enum": ["dev", "prod"] }, "mapping": { "type": "array", "maxItems": 100, "items": { "$ref": "#/$defs/ServiceMapping" } }, "iac": { "const": "opentofu-hcl" }, "pipeline": { "const": "github-actions-oidc" } } };
var pattern17 = new RegExp("^[a-z0-9][a-z0-9-]*$", "u");
function validate619(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.nodeId === void 0 && (missing0 = "nodeId") || data.mappingId === void 0 && (missing0 = "mappingId")) {
        validate619.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "nodeId" || key0 === "mappingId")) {
            validate619.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.nodeId !== void 0) {
            const _errs2 = errors;
            if (!validate53(data.nodeId, { instancePath: instancePath + "/nodeId", parentData: data, parentDataProperty: "nodeId", rootData })) {
              vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
              errors = vErrors.length;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.mappingId !== void 0) {
              const _errs3 = errors;
              if (!validate603(data.mappingId, { instancePath: instancePath + "/mappingId", parentData: data, parentDataProperty: "mappingId", rootData })) {
                vErrors = vErrors === null ? validate603.errors : vErrors.concat(validate603.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
          }
        }
      }
    } else {
      validate619.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate619.errors = vErrors;
  return errors === 0;
}
function validate618(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.target === void 0 && (missing0 = "target") || data.environment === void 0 && (missing0 = "environment") || data.mapping === void 0 && (missing0 = "mapping") || data.iac === void 0 && (missing0 = "iac") || data.pipeline === void 0 && (missing0 = "pipeline")) {
        validate618.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "target" || key0 === "region" || key0 === "environment" || key0 === "mapping" || key0 === "iac" || key0 === "pipeline")) {
            validate618.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.target !== void 0) {
            let data0 = data.target;
            const _errs2 = errors;
            if (typeof data0 !== "string") {
              validate618.errors = [{ instancePath: instancePath + "/target", keyword: "type", params: { type: "string" }, message: "must be string" }];
              return false;
            }
            if (!(data0 === "local" || data0 === "azure" || data0 === "aws" || data0 === "gcp")) {
              validate618.errors = [{ instancePath: instancePath + "/target", keyword: "enum", params: { allowedValues: schema155.properties.target.enum }, message: "must be equal to one of the allowed values" }];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.region !== void 0) {
              let data1 = data.region;
              const _errs4 = errors;
              if (errors === _errs4) {
                if (typeof data1 === "string") {
                  if (func2(data1) > 64) {
                    validate618.errors = [{ instancePath: instancePath + "/region", keyword: "maxLength", params: { limit: 64 }, message: "must NOT have more than 64 characters" }];
                    return false;
                  } else {
                    if (!pattern17.test(data1)) {
                      validate618.errors = [{ instancePath: instancePath + "/region", keyword: "pattern", params: { pattern: "^[a-z0-9][a-z0-9-]*$" }, message: 'must match pattern "^[a-z0-9][a-z0-9-]*$"' }];
                      return false;
                    }
                  }
                } else {
                  validate618.errors = [{ instancePath: instancePath + "/region", keyword: "type", params: { type: "string" }, message: "must be string" }];
                  return false;
                }
              }
              var valid0 = _errs4 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.environment !== void 0) {
                let data2 = data.environment;
                const _errs6 = errors;
                if (typeof data2 !== "string") {
                  validate618.errors = [{ instancePath: instancePath + "/environment", keyword: "type", params: { type: "string" }, message: "must be string" }];
                  return false;
                }
                if (!(data2 === "dev" || data2 === "prod")) {
                  validate618.errors = [{ instancePath: instancePath + "/environment", keyword: "enum", params: { allowedValues: schema155.properties.environment.enum }, message: "must be equal to one of the allowed values" }];
                  return false;
                }
                var valid0 = _errs6 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.mapping !== void 0) {
                  let data3 = data.mapping;
                  const _errs8 = errors;
                  if (errors === _errs8) {
                    if (Array.isArray(data3)) {
                      if (data3.length > 100) {
                        validate618.errors = [{ instancePath: instancePath + "/mapping", keyword: "maxItems", params: { limit: 100 }, message: "must NOT have more than 100 items" }];
                        return false;
                      } else {
                        var valid1 = true;
                        const len0 = data3.length;
                        for (let i0 = 0; i0 < len0; i0++) {
                          const _errs10 = errors;
                          if (!validate619(data3[i0], { instancePath: instancePath + "/mapping/" + i0, parentData: data3, parentDataProperty: i0, rootData })) {
                            vErrors = vErrors === null ? validate619.errors : vErrors.concat(validate619.errors);
                            errors = vErrors.length;
                          }
                          var valid1 = _errs10 === errors;
                          if (!valid1) {
                            break;
                          }
                        }
                      }
                    } else {
                      validate618.errors = [{ instancePath: instancePath + "/mapping", keyword: "type", params: { type: "array" }, message: "must be array" }];
                      return false;
                    }
                  }
                  var valid0 = _errs8 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.iac !== void 0) {
                    const _errs11 = errors;
                    if ("opentofu-hcl" !== data.iac) {
                      validate618.errors = [{ instancePath: instancePath + "/iac", keyword: "const", params: { allowedValue: "opentofu-hcl" }, message: "must be equal to constant" }];
                      return false;
                    }
                    var valid0 = _errs11 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.pipeline !== void 0) {
                      const _errs12 = errors;
                      if ("github-actions-oidc" !== data.pipeline) {
                        validate618.errors = [{ instancePath: instancePath + "/pipeline", keyword: "const", params: { allowedValue: "github-actions-oidc" }, message: "must be equal to constant" }];
                        return false;
                      }
                      var valid0 = _errs12 === errors;
                    } else {
                      var valid0 = true;
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate618.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate618.errors = vErrors;
  return errors === 0;
}
function validate599(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.catalogVersion === void 0 && (missing0 = "catalogVersion") || data.global === void 0 && (missing0 = "global") || data.overrides === void 0 && (missing0 = "overrides") || data.deployment === void 0 && (missing0 = "deployment")) {
        validate599.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "catalogVersion" || key0 === "global" || key0 === "overrides" || key0 === "deployment")) {
            validate599.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.catalogVersion !== void 0) {
            const _errs2 = errors;
            if (!validate65(data.catalogVersion, { instancePath: instancePath + "/catalogVersion", parentData: data, parentDataProperty: "catalogVersion", rootData })) {
              vErrors = vErrors === null ? validate65.errors : vErrors.concat(validate65.errors);
              errors = vErrors.length;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.global !== void 0) {
              const _errs3 = errors;
              if (!validate601(data.global, { instancePath: instancePath + "/global", parentData: data, parentDataProperty: "global", rootData })) {
                vErrors = vErrors === null ? validate601.errors : vErrors.concat(validate601.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.overrides !== void 0) {
                let data2 = data.overrides;
                const _errs4 = errors;
                if (errors === _errs4) {
                  if (Array.isArray(data2)) {
                    if (data2.length > 100) {
                      validate599.errors = [{ instancePath: instancePath + "/overrides", keyword: "maxItems", params: { limit: 100 }, message: "must NOT have more than 100 items" }];
                      return false;
                    } else {
                      var valid1 = true;
                      const len0 = data2.length;
                      for (let i0 = 0; i0 < len0; i0++) {
                        const _errs6 = errors;
                        if (!validate613(data2[i0], { instancePath: instancePath + "/overrides/" + i0, parentData: data2, parentDataProperty: i0, rootData })) {
                          vErrors = vErrors === null ? validate613.errors : vErrors.concat(validate613.errors);
                          errors = vErrors.length;
                        }
                        var valid1 = _errs6 === errors;
                        if (!valid1) {
                          break;
                        }
                      }
                    }
                  } else {
                    validate599.errors = [{ instancePath: instancePath + "/overrides", keyword: "type", params: { type: "array" }, message: "must be array" }];
                    return false;
                  }
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.deployment !== void 0) {
                  const _errs7 = errors;
                  if (!validate618(data.deployment, { instancePath: instancePath + "/deployment", parentData: data, parentDataProperty: "deployment", rootData })) {
                    vErrors = vErrors === null ? validate618.errors : vErrors.concat(validate618.errors);
                    errors = vErrors.length;
                  }
                  var valid0 = _errs7 === errors;
                } else {
                  var valid0 = true;
                }
              }
            }
          }
        }
      }
    } else {
      validate599.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate599.errors = vErrors;
  return errors === 0;
}
var schema157 = { "type": "object", "additionalProperties": false, "required": ["system", "components", "applications", "technologies", "patterns", "qualityRequirements", "decisions", "constraints", "assumptions", "delivery"], "properties": { "system": { "$ref": "#/$defs/SystemDesign" }, "components": { "type": "array", "maxItems": 100, "items": { "$ref": "#/$defs/ComponentDesign" } }, "applications": { "type": "array", "maxItems": 50, "items": { "$ref": "#/$defs/ApplicationDesign" } }, "technologies": { "type": "array", "maxItems": 200, "items": { "$ref": "#/$defs/TechnologySelection" } }, "patterns": { "type": "array", "maxItems": 100, "items": { "$ref": "#/$defs/PatternSelection" } }, "qualityRequirements": { "type": "array", "maxItems": 100, "items": { "$ref": "#/$defs/QualityRequirement" } }, "decisions": { "type": "array", "maxItems": 100, "items": { "$ref": "#/$defs/DesignDecision" } }, "constraints": { "type": "array", "maxItems": 50, "items": { "$ref": "#/$defs/DesignNote" } }, "assumptions": { "type": "array", "maxItems": 50, "items": { "$ref": "#/$defs/DesignNote" } }, "delivery": { "$ref": "#/$defs/Delivery" } } };
var schema159 = { "type": "object", "additionalProperties": false, "required": ["status"], "properties": { "status": { "type": "string", "enum": ["confirmed", "proposed", "unresolved", "delegated"] }, "source": { "type": "string", "enum": ["user", "inherited", "default", "recommendation"] }, "strength": { "type": "string", "enum": ["required", "recommended", "optional", "preference"] }, "rationale": { "$ref": "#/$defs/Description" } } };
function validate627(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.status === void 0 && (missing0 = "status")) {
        validate627.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "status" || key0 === "source" || key0 === "strength" || key0 === "rationale")) {
            validate627.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.status !== void 0) {
            let data0 = data.status;
            const _errs2 = errors;
            if (typeof data0 !== "string") {
              validate627.errors = [{ instancePath: instancePath + "/status", keyword: "type", params: { type: "string" }, message: "must be string" }];
              return false;
            }
            if (!(data0 === "confirmed" || data0 === "proposed" || data0 === "unresolved" || data0 === "delegated")) {
              validate627.errors = [{ instancePath: instancePath + "/status", keyword: "enum", params: { allowedValues: schema159.properties.status.enum }, message: "must be equal to one of the allowed values" }];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.source !== void 0) {
              let data1 = data.source;
              const _errs4 = errors;
              if (typeof data1 !== "string") {
                validate627.errors = [{ instancePath: instancePath + "/source", keyword: "type", params: { type: "string" }, message: "must be string" }];
                return false;
              }
              if (!(data1 === "user" || data1 === "inherited" || data1 === "default" || data1 === "recommendation")) {
                validate627.errors = [{ instancePath: instancePath + "/source", keyword: "enum", params: { allowedValues: schema159.properties.source.enum }, message: "must be equal to one of the allowed values" }];
                return false;
              }
              var valid0 = _errs4 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.strength !== void 0) {
                let data2 = data.strength;
                const _errs6 = errors;
                if (typeof data2 !== "string") {
                  validate627.errors = [{ instancePath: instancePath + "/strength", keyword: "type", params: { type: "string" }, message: "must be string" }];
                  return false;
                }
                if (!(data2 === "required" || data2 === "recommended" || data2 === "optional" || data2 === "preference")) {
                  validate627.errors = [{ instancePath: instancePath + "/strength", keyword: "enum", params: { allowedValues: schema159.properties.strength.enum }, message: "must be equal to one of the allowed values" }];
                  return false;
                }
                var valid0 = _errs6 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.rationale !== void 0) {
                  const _errs8 = errors;
                  if (!validate57(data.rationale, { instancePath: instancePath + "/rationale", parentData: data, parentDataProperty: "rationale", rootData })) {
                    vErrors = vErrors === null ? validate57.errors : vErrors.concat(validate57.errors);
                    errors = vErrors.length;
                  }
                  var valid0 = _errs8 === errors;
                } else {
                  var valid0 = true;
                }
              }
            }
          }
        }
      }
    } else {
      validate627.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate627.errors = vErrors;
  return errors === 0;
}
function validate626(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.styleDecision === void 0 && (missing0 = "styleDecision") || data.summary === void 0 && (missing0 = "summary")) {
        validate626.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "styleDecision" || key0 === "summary")) {
            validate626.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.styleDecision !== void 0) {
            const _errs2 = errors;
            if (!validate627(data.styleDecision, { instancePath: instancePath + "/styleDecision", parentData: data, parentDataProperty: "styleDecision", rootData })) {
              vErrors = vErrors === null ? validate627.errors : vErrors.concat(validate627.errors);
              errors = vErrors.length;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.summary !== void 0) {
              const _errs3 = errors;
              if (!validate57(data.summary, { instancePath: instancePath + "/summary", parentData: data, parentDataProperty: "summary", rootData })) {
                vErrors = vErrors === null ? validate57.errors : vErrors.concat(validate57.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
          }
        }
      }
    } else {
      validate626.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate626.errors = vErrors;
  return errors === 0;
}
function validate632(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.nodeId === void 0 && (missing0 = "nodeId") || data.responsibilities === void 0 && (missing0 = "responsibilities")) {
        validate632.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "nodeId" || key0 === "responsibilities")) {
            validate632.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.nodeId !== void 0) {
            const _errs2 = errors;
            if (!validate53(data.nodeId, { instancePath: instancePath + "/nodeId", parentData: data, parentDataProperty: "nodeId", rootData })) {
              vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
              errors = vErrors.length;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.responsibilities !== void 0) {
              let data1 = data.responsibilities;
              const _errs3 = errors;
              if (errors === _errs3) {
                if (Array.isArray(data1)) {
                  if (data1.length > 10) {
                    validate632.errors = [{ instancePath: instancePath + "/responsibilities", keyword: "maxItems", params: { limit: 10 }, message: "must NOT have more than 10 items" }];
                    return false;
                  } else {
                    var valid1 = true;
                    const len0 = data1.length;
                    for (let i0 = 0; i0 < len0; i0++) {
                      const _errs5 = errors;
                      if (!validate420(data1[i0], { instancePath: instancePath + "/responsibilities/" + i0, parentData: data1, parentDataProperty: i0, rootData })) {
                        vErrors = vErrors === null ? validate420.errors : vErrors.concat(validate420.errors);
                        errors = vErrors.length;
                      }
                      var valid1 = _errs5 === errors;
                      if (!valid1) {
                        break;
                      }
                    }
                  }
                } else {
                  validate632.errors = [{ instancePath: instancePath + "/responsibilities", keyword: "type", params: { type: "array" }, message: "must be array" }];
                  return false;
                }
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
          }
        }
      }
    } else {
      validate632.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate632.errors = vErrors;
  return errors === 0;
}
var schema162 = { "type": "string", "enum": ["layered", "clean", "hexagonal", "vertical-slice", "modular"] };
function validate640(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (typeof data !== "string") {
    validate640.errors = [{ instancePath, keyword: "type", params: { type: "string" }, message: "must be string" }];
    return false;
  }
  if (!(data === "layered" || data === "clean" || data === "hexagonal" || data === "vertical-slice" || data === "modular")) {
    validate640.errors = [{ instancePath, keyword: "enum", params: { allowedValues: schema162.enum }, message: "must be equal to one of the allowed values" }];
    return false;
  }
  validate640.errors = vErrors;
  return errors === 0;
}
function validate643(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.id === void 0 && (missing0 = "id") || data.name === void 0 && (missing0 = "name") || data.responsibility === void 0 && (missing0 = "responsibility")) {
        validate643.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "id" || key0 === "name" || key0 === "responsibility")) {
            validate643.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.id !== void 0) {
            const _errs2 = errors;
            if (!validate53(data.id, { instancePath: instancePath + "/id", parentData: data, parentDataProperty: "id", rootData })) {
              vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
              errors = vErrors.length;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.name !== void 0) {
              const _errs3 = errors;
              if (!validate55(data.name, { instancePath: instancePath + "/name", parentData: data, parentDataProperty: "name", rootData })) {
                vErrors = vErrors === null ? validate55.errors : vErrors.concat(validate55.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.responsibility !== void 0) {
                const _errs4 = errors;
                if (!validate57(data.responsibility, { instancePath: instancePath + "/responsibility", parentData: data, parentDataProperty: "responsibility", rootData })) {
                  vErrors = vErrors === null ? validate57.errors : vErrors.concat(validate57.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
            }
          }
        }
      }
    } else {
      validate643.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate643.errors = vErrors;
  return errors === 0;
}
var schema164 = { "type": "object", "additionalProperties": false, "required": ["id", "fromModuleId", "toModuleId", "rule"], "properties": { "id": { "$ref": "#/$defs/Id" }, "fromModuleId": { "$ref": "#/$defs/Id" }, "toModuleId": { "$ref": "#/$defs/Id" }, "rule": { "type": "string", "enum": ["allowed", "forbidden"] } } };
function validate648(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.id === void 0 && (missing0 = "id") || data.fromModuleId === void 0 && (missing0 = "fromModuleId") || data.toModuleId === void 0 && (missing0 = "toModuleId") || data.rule === void 0 && (missing0 = "rule")) {
        validate648.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "id" || key0 === "fromModuleId" || key0 === "toModuleId" || key0 === "rule")) {
            validate648.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.id !== void 0) {
            const _errs2 = errors;
            if (!validate53(data.id, { instancePath: instancePath + "/id", parentData: data, parentDataProperty: "id", rootData })) {
              vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
              errors = vErrors.length;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.fromModuleId !== void 0) {
              const _errs3 = errors;
              if (!validate53(data.fromModuleId, { instancePath: instancePath + "/fromModuleId", parentData: data, parentDataProperty: "fromModuleId", rootData })) {
                vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.toModuleId !== void 0) {
                const _errs4 = errors;
                if (!validate53(data.toModuleId, { instancePath: instancePath + "/toModuleId", parentData: data, parentDataProperty: "toModuleId", rootData })) {
                  vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.rule !== void 0) {
                  let data3 = data.rule;
                  const _errs5 = errors;
                  if (typeof data3 !== "string") {
                    validate648.errors = [{ instancePath: instancePath + "/rule", keyword: "type", params: { type: "string" }, message: "must be string" }];
                    return false;
                  }
                  if (!(data3 === "allowed" || data3 === "forbidden")) {
                    validate648.errors = [{ instancePath: instancePath + "/rule", keyword: "enum", params: { allowedValues: schema164.properties.rule.enum }, message: "must be equal to one of the allowed values" }];
                    return false;
                  }
                  var valid0 = _errs5 === errors;
                } else {
                  var valid0 = true;
                }
              }
            }
          }
        }
      }
    } else {
      validate648.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate648.errors = vErrors;
  return errors === 0;
}
function validate636(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.id === void 0 && (missing0 = "id") || data.name === void 0 && (missing0 = "name") || data.nodeIds === void 0 && (missing0 = "nodeIds") || data.organizationDecision === void 0 && (missing0 = "organizationDecision") || data.modules === void 0 && (missing0 = "modules") || data.dependencyRules === void 0 && (missing0 = "dependencyRules") || data.conventions === void 0 && (missing0 = "conventions")) {
        validate636.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "id" || key0 === "name" || key0 === "nodeIds" || key0 === "organization" || key0 === "organizationDecision" || key0 === "modules" || key0 === "dependencyRules" || key0 === "conventions")) {
            validate636.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.id !== void 0) {
            const _errs2 = errors;
            if (!validate53(data.id, { instancePath: instancePath + "/id", parentData: data, parentDataProperty: "id", rootData })) {
              vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
              errors = vErrors.length;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.name !== void 0) {
              const _errs3 = errors;
              if (!validate55(data.name, { instancePath: instancePath + "/name", parentData: data, parentDataProperty: "name", rootData })) {
                vErrors = vErrors === null ? validate55.errors : vErrors.concat(validate55.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.nodeIds !== void 0) {
                let data2 = data.nodeIds;
                const _errs4 = errors;
                if (errors === _errs4) {
                  if (Array.isArray(data2)) {
                    if (data2.length > 100) {
                      validate636.errors = [{ instancePath: instancePath + "/nodeIds", keyword: "maxItems", params: { limit: 100 }, message: "must NOT have more than 100 items" }];
                      return false;
                    } else {
                      var valid1 = true;
                      const len0 = data2.length;
                      for (let i0 = 0; i0 < len0; i0++) {
                        const _errs6 = errors;
                        if (!validate53(data2[i0], { instancePath: instancePath + "/nodeIds/" + i0, parentData: data2, parentDataProperty: i0, rootData })) {
                          vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                          errors = vErrors.length;
                        }
                        var valid1 = _errs6 === errors;
                        if (!valid1) {
                          break;
                        }
                      }
                    }
                  } else {
                    validate636.errors = [{ instancePath: instancePath + "/nodeIds", keyword: "type", params: { type: "array" }, message: "must be array" }];
                    return false;
                  }
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.organization !== void 0) {
                  const _errs7 = errors;
                  if (!validate640(data.organization, { instancePath: instancePath + "/organization", parentData: data, parentDataProperty: "organization", rootData })) {
                    vErrors = vErrors === null ? validate640.errors : vErrors.concat(validate640.errors);
                    errors = vErrors.length;
                  }
                  var valid0 = _errs7 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.organizationDecision !== void 0) {
                    const _errs8 = errors;
                    if (!validate627(data.organizationDecision, { instancePath: instancePath + "/organizationDecision", parentData: data, parentDataProperty: "organizationDecision", rootData })) {
                      vErrors = vErrors === null ? validate627.errors : vErrors.concat(validate627.errors);
                      errors = vErrors.length;
                    }
                    var valid0 = _errs8 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.modules !== void 0) {
                      let data6 = data.modules;
                      const _errs9 = errors;
                      if (errors === _errs9) {
                        if (Array.isArray(data6)) {
                          if (data6.length > 32) {
                            validate636.errors = [{ instancePath: instancePath + "/modules", keyword: "maxItems", params: { limit: 32 }, message: "must NOT have more than 32 items" }];
                            return false;
                          } else {
                            var valid2 = true;
                            const len1 = data6.length;
                            for (let i1 = 0; i1 < len1; i1++) {
                              const _errs11 = errors;
                              if (!validate643(data6[i1], { instancePath: instancePath + "/modules/" + i1, parentData: data6, parentDataProperty: i1, rootData })) {
                                vErrors = vErrors === null ? validate643.errors : vErrors.concat(validate643.errors);
                                errors = vErrors.length;
                              }
                              var valid2 = _errs11 === errors;
                              if (!valid2) {
                                break;
                              }
                            }
                          }
                        } else {
                          validate636.errors = [{ instancePath: instancePath + "/modules", keyword: "type", params: { type: "array" }, message: "must be array" }];
                          return false;
                        }
                      }
                      var valid0 = _errs9 === errors;
                    } else {
                      var valid0 = true;
                    }
                    if (valid0) {
                      if (data.dependencyRules !== void 0) {
                        let data8 = data.dependencyRules;
                        const _errs12 = errors;
                        if (errors === _errs12) {
                          if (Array.isArray(data8)) {
                            if (data8.length > 128) {
                              validate636.errors = [{ instancePath: instancePath + "/dependencyRules", keyword: "maxItems", params: { limit: 128 }, message: "must NOT have more than 128 items" }];
                              return false;
                            } else {
                              var valid3 = true;
                              const len2 = data8.length;
                              for (let i2 = 0; i2 < len2; i2++) {
                                const _errs14 = errors;
                                if (!validate648(data8[i2], { instancePath: instancePath + "/dependencyRules/" + i2, parentData: data8, parentDataProperty: i2, rootData })) {
                                  vErrors = vErrors === null ? validate648.errors : vErrors.concat(validate648.errors);
                                  errors = vErrors.length;
                                }
                                var valid3 = _errs14 === errors;
                                if (!valid3) {
                                  break;
                                }
                              }
                            }
                          } else {
                            validate636.errors = [{ instancePath: instancePath + "/dependencyRules", keyword: "type", params: { type: "array" }, message: "must be array" }];
                            return false;
                          }
                        }
                        var valid0 = _errs12 === errors;
                      } else {
                        var valid0 = true;
                      }
                      if (valid0) {
                        if (data.conventions !== void 0) {
                          let data10 = data.conventions;
                          const _errs15 = errors;
                          if (errors === _errs15) {
                            if (Array.isArray(data10)) {
                              if (data10.length > 20) {
                                validate636.errors = [{ instancePath: instancePath + "/conventions", keyword: "maxItems", params: { limit: 20 }, message: "must NOT have more than 20 items" }];
                                return false;
                              } else {
                                var valid4 = true;
                                const len3 = data10.length;
                                for (let i3 = 0; i3 < len3; i3++) {
                                  const _errs17 = errors;
                                  if (!validate420(data10[i3], { instancePath: instancePath + "/conventions/" + i3, parentData: data10, parentDataProperty: i3, rootData })) {
                                    vErrors = vErrors === null ? validate420.errors : vErrors.concat(validate420.errors);
                                    errors = vErrors.length;
                                  }
                                  var valid4 = _errs17 === errors;
                                  if (!valid4) {
                                    break;
                                  }
                                }
                              }
                            } else {
                              validate636.errors = [{ instancePath: instancePath + "/conventions", keyword: "type", params: { type: "array" }, message: "must be array" }];
                              return false;
                            }
                          }
                          var valid0 = _errs15 === errors;
                        } else {
                          var valid0 = true;
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate636.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate636.errors = vErrors;
  return errors === 0;
}
var schema166 = { "type": "string", "enum": ["language-framework", "api-communication", "async-messaging", "database", "cache", "storage", "search", "hosting", "data-access", "validation", "authentication", "resilience", "observability", "testing", "api-documentation", "ai-model"] };
function validate657(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (typeof data !== "string") {
    validate657.errors = [{ instancePath, keyword: "type", params: { type: "string" }, message: "must be string" }];
    return false;
  }
  if (!(data === "language-framework" || data === "api-communication" || data === "async-messaging" || data === "database" || data === "cache" || data === "storage" || data === "search" || data === "hosting" || data === "data-access" || data === "validation" || data === "authentication" || data === "resilience" || data === "observability" || data === "testing" || data === "api-documentation" || data === "ai-model")) {
    validate657.errors = [{ instancePath, keyword: "enum", params: { allowedValues: schema166.enum }, message: "must be equal to one of the allowed values" }];
    return false;
  }
  validate657.errors = vErrors;
  return errors === 0;
}
var schema167 = { "type": "object", "additionalProperties": false, "required": ["level"], "properties": { "level": { "type": "string", "enum": ["system", "application", "component", "connection"] }, "targetId": { "$ref": "#/$defs/Id" } } };
function validate659(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.level === void 0 && (missing0 = "level")) {
        validate659.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "level" || key0 === "targetId")) {
            validate659.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.level !== void 0) {
            let data0 = data.level;
            const _errs2 = errors;
            if (typeof data0 !== "string") {
              validate659.errors = [{ instancePath: instancePath + "/level", keyword: "type", params: { type: "string" }, message: "must be string" }];
              return false;
            }
            if (!(data0 === "system" || data0 === "application" || data0 === "component" || data0 === "connection")) {
              validate659.errors = [{ instancePath: instancePath + "/level", keyword: "enum", params: { allowedValues: schema167.properties.level.enum }, message: "must be equal to one of the allowed values" }];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.targetId !== void 0) {
              const _errs4 = errors;
              if (!validate53(data.targetId, { instancePath: instancePath + "/targetId", parentData: data, parentDataProperty: "targetId", rootData })) {
                vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs4 === errors;
            } else {
              var valid0 = true;
            }
          }
        }
      }
    } else {
      validate659.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate659.errors = vErrors;
  return errors === 0;
}
function validate655(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.id === void 0 && (missing0 = "id") || data.capability === void 0 && (missing0 = "capability") || data.scope === void 0 && (missing0 = "scope") || data.decision === void 0 && (missing0 = "decision")) {
        validate655.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "id" || key0 === "capability" || key0 === "scope" || key0 === "choice" || key0 === "decision")) {
            validate655.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.id !== void 0) {
            const _errs2 = errors;
            if (!validate53(data.id, { instancePath: instancePath + "/id", parentData: data, parentDataProperty: "id", rootData })) {
              vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
              errors = vErrors.length;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.capability !== void 0) {
              const _errs3 = errors;
              if (!validate657(data.capability, { instancePath: instancePath + "/capability", parentData: data, parentDataProperty: "capability", rootData })) {
                vErrors = vErrors === null ? validate657.errors : vErrors.concat(validate657.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.scope !== void 0) {
                const _errs4 = errors;
                if (!validate659(data.scope, { instancePath: instancePath + "/scope", parentData: data, parentDataProperty: "scope", rootData })) {
                  vErrors = vErrors === null ? validate659.errors : vErrors.concat(validate659.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.choice !== void 0) {
                  let data3 = data.choice;
                  const _errs5 = errors;
                  if (errors === _errs5) {
                    if (typeof data3 === "string") {
                      if (func2(data3) > 100) {
                        validate655.errors = [{ instancePath: instancePath + "/choice", keyword: "maxLength", params: { limit: 100 }, message: "must NOT have more than 100 characters" }];
                        return false;
                      } else {
                        if (func2(data3) < 1) {
                          validate655.errors = [{ instancePath: instancePath + "/choice", keyword: "minLength", params: { limit: 1 }, message: "must NOT have fewer than 1 characters" }];
                          return false;
                        } else {
                          if (!pattern4.test(data3)) {
                            validate655.errors = [{ instancePath: instancePath + "/choice", keyword: "pattern", params: { pattern: "^[^\\u0000-\\u001f\\u007f]+$" }, message: 'must match pattern "^[^\\u0000-\\u001f\\u007f]+$"' }];
                            return false;
                          }
                        }
                      }
                    } else {
                      validate655.errors = [{ instancePath: instancePath + "/choice", keyword: "type", params: { type: "string" }, message: "must be string" }];
                      return false;
                    }
                  }
                  var valid0 = _errs5 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.decision !== void 0) {
                    const _errs7 = errors;
                    if (!validate627(data.decision, { instancePath: instancePath + "/decision", parentData: data, parentDataProperty: "decision", rootData })) {
                      vErrors = vErrors === null ? validate627.errors : vErrors.concat(validate627.errors);
                      errors = vErrors.length;
                    }
                    var valid0 = _errs7 === errors;
                  } else {
                    var valid0 = true;
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate655.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate655.errors = vErrors;
  return errors === 0;
}
var schema169 = { "type": "string", "enum": ["retry", "timeout", "circuit-breaker", "bulkhead", "rate-limiting", "cache-aside", "transactional-outbox", "idempotent-consumer", "dead-letter-queue", "saga", "cqrs", "event-sourcing", "guardrails", "human-approval", "least-privilege-tools", "model-fallback", "token-budget", "evaluation-suite", "retrieval-augmented-generation"] };
function validate666(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (typeof data !== "string") {
    validate666.errors = [{ instancePath, keyword: "type", params: { type: "string" }, message: "must be string" }];
    return false;
  }
  if (!(data === "retry" || data === "timeout" || data === "circuit-breaker" || data === "bulkhead" || data === "rate-limiting" || data === "cache-aside" || data === "transactional-outbox" || data === "idempotent-consumer" || data === "dead-letter-queue" || data === "saga" || data === "cqrs" || data === "event-sourcing" || data === "guardrails" || data === "human-approval" || data === "least-privilege-tools" || data === "model-fallback" || data === "token-budget" || data === "evaluation-suite" || data === "retrieval-augmented-generation")) {
    validate666.errors = [{ instancePath, keyword: "enum", params: { allowedValues: schema169.enum }, message: "must be equal to one of the allowed values" }];
    return false;
  }
  validate666.errors = vErrors;
  return errors === 0;
}
function validate664(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.id === void 0 && (missing0 = "id") || data.pattern === void 0 && (missing0 = "pattern") || data.scope === void 0 && (missing0 = "scope") || data.purpose === void 0 && (missing0 = "purpose") || data.decision === void 0 && (missing0 = "decision") || data.verification === void 0 && (missing0 = "verification")) {
        validate664.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "id" || key0 === "pattern" || key0 === "scope" || key0 === "purpose" || key0 === "decision" || key0 === "verification")) {
            validate664.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.id !== void 0) {
            const _errs2 = errors;
            if (!validate53(data.id, { instancePath: instancePath + "/id", parentData: data, parentDataProperty: "id", rootData })) {
              vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
              errors = vErrors.length;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.pattern !== void 0) {
              const _errs3 = errors;
              if (!validate666(data.pattern, { instancePath: instancePath + "/pattern", parentData: data, parentDataProperty: "pattern", rootData })) {
                vErrors = vErrors === null ? validate666.errors : vErrors.concat(validate666.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.scope !== void 0) {
                const _errs4 = errors;
                if (!validate659(data.scope, { instancePath: instancePath + "/scope", parentData: data, parentDataProperty: "scope", rootData })) {
                  vErrors = vErrors === null ? validate659.errors : vErrors.concat(validate659.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.purpose !== void 0) {
                  const _errs5 = errors;
                  if (!validate57(data.purpose, { instancePath: instancePath + "/purpose", parentData: data, parentDataProperty: "purpose", rootData })) {
                    vErrors = vErrors === null ? validate57.errors : vErrors.concat(validate57.errors);
                    errors = vErrors.length;
                  }
                  var valid0 = _errs5 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.decision !== void 0) {
                    const _errs6 = errors;
                    if (!validate627(data.decision, { instancePath: instancePath + "/decision", parentData: data, parentDataProperty: "decision", rootData })) {
                      vErrors = vErrors === null ? validate627.errors : vErrors.concat(validate627.errors);
                      errors = vErrors.length;
                    }
                    var valid0 = _errs6 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.verification !== void 0) {
                      let data5 = data.verification;
                      const _errs7 = errors;
                      if (errors === _errs7) {
                        if (Array.isArray(data5)) {
                          if (data5.length > 10) {
                            validate664.errors = [{ instancePath: instancePath + "/verification", keyword: "maxItems", params: { limit: 10 }, message: "must NOT have more than 10 items" }];
                            return false;
                          } else {
                            var valid1 = true;
                            const len0 = data5.length;
                            for (let i0 = 0; i0 < len0; i0++) {
                              const _errs9 = errors;
                              if (!validate420(data5[i0], { instancePath: instancePath + "/verification/" + i0, parentData: data5, parentDataProperty: i0, rootData })) {
                                vErrors = vErrors === null ? validate420.errors : vErrors.concat(validate420.errors);
                                errors = vErrors.length;
                              }
                              var valid1 = _errs9 === errors;
                              if (!valid1) {
                                break;
                              }
                            }
                          }
                        } else {
                          validate664.errors = [{ instancePath: instancePath + "/verification", keyword: "type", params: { type: "array" }, message: "must be array" }];
                          return false;
                        }
                      }
                      var valid0 = _errs7 === errors;
                    } else {
                      var valid0 = true;
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate664.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate664.errors = vErrors;
  return errors === 0;
}
var schema170 = { "type": "object", "additionalProperties": false, "required": ["id", "attribute", "scope", "requirement", "mechanisms", "implementation", "verification", "decision"], "properties": { "id": { "$ref": "#/$defs/Id" }, "attribute": { "$ref": "#/$defs/QualityAttribute" }, "scope": { "$ref": "#/$defs/DesignScope" }, "requirement": { "$ref": "#/$defs/Statement" }, "target": { "$ref": "#/$defs/QualityTarget" }, "mechanisms": { "type": "array", "maxItems": 10, "items": { "$ref": "#/$defs/Statement" } }, "implementation": { "type": "array", "maxItems": 10, "items": { "$ref": "#/$defs/Statement" } }, "verification": { "type": "array", "maxItems": 10, "items": { "$ref": "#/$defs/Statement" } }, "decision": { "$ref": "#/$defs/Decision" } } };
var schema171 = { "type": "string", "enum": ["reliability", "security", "observability", "performance-scaling", "data-integrity", "maintainability-testability", "operations-cost"] };
function validate675(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (typeof data !== "string") {
    validate675.errors = [{ instancePath, keyword: "type", params: { type: "string" }, message: "must be string" }];
    return false;
  }
  if (!(data === "reliability" || data === "security" || data === "observability" || data === "performance-scaling" || data === "data-integrity" || data === "maintainability-testability" || data === "operations-cost")) {
    validate675.errors = [{ instancePath, keyword: "enum", params: { allowedValues: schema171.enum }, message: "must be equal to one of the allowed values" }];
    return false;
  }
  validate675.errors = vErrors;
  return errors === 0;
}
var schema172 = { "type": "object", "additionalProperties": false, "required": ["metric", "comparator", "value", "unit"], "properties": { "metric": { "type": "string", "minLength": 1, "maxLength": 64, "pattern": "^[^\\u0000-\\u001f\\u007f]+$" }, "comparator": { "type": "string", "enum": ["at-most", "at-least", "equals"] }, "value": { "type": "number", "minimum": 0, "maximum": 1e12 }, "unit": { "type": "string", "minLength": 1, "maxLength": 24, "pattern": "^[^\\u0000-\\u001f\\u007f]+$" } } };
function validate679(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.metric === void 0 && (missing0 = "metric") || data.comparator === void 0 && (missing0 = "comparator") || data.value === void 0 && (missing0 = "value") || data.unit === void 0 && (missing0 = "unit")) {
        validate679.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "metric" || key0 === "comparator" || key0 === "value" || key0 === "unit")) {
            validate679.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.metric !== void 0) {
            let data0 = data.metric;
            const _errs2 = errors;
            if (errors === _errs2) {
              if (typeof data0 === "string") {
                if (func2(data0) > 64) {
                  validate679.errors = [{ instancePath: instancePath + "/metric", keyword: "maxLength", params: { limit: 64 }, message: "must NOT have more than 64 characters" }];
                  return false;
                } else {
                  if (func2(data0) < 1) {
                    validate679.errors = [{ instancePath: instancePath + "/metric", keyword: "minLength", params: { limit: 1 }, message: "must NOT have fewer than 1 characters" }];
                    return false;
                  } else {
                    if (!pattern4.test(data0)) {
                      validate679.errors = [{ instancePath: instancePath + "/metric", keyword: "pattern", params: { pattern: "^[^\\u0000-\\u001f\\u007f]+$" }, message: 'must match pattern "^[^\\u0000-\\u001f\\u007f]+$"' }];
                      return false;
                    }
                  }
                }
              } else {
                validate679.errors = [{ instancePath: instancePath + "/metric", keyword: "type", params: { type: "string" }, message: "must be string" }];
                return false;
              }
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.comparator !== void 0) {
              let data1 = data.comparator;
              const _errs4 = errors;
              if (typeof data1 !== "string") {
                validate679.errors = [{ instancePath: instancePath + "/comparator", keyword: "type", params: { type: "string" }, message: "must be string" }];
                return false;
              }
              if (!(data1 === "at-most" || data1 === "at-least" || data1 === "equals")) {
                validate679.errors = [{ instancePath: instancePath + "/comparator", keyword: "enum", params: { allowedValues: schema172.properties.comparator.enum }, message: "must be equal to one of the allowed values" }];
                return false;
              }
              var valid0 = _errs4 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.value !== void 0) {
                let data2 = data.value;
                const _errs6 = errors;
                if (errors === _errs6) {
                  if (typeof data2 == "number" && isFinite(data2)) {
                    if (data2 > 1e12 || isNaN(data2)) {
                      validate679.errors = [{ instancePath: instancePath + "/value", keyword: "maximum", params: { comparison: "<=", limit: 1e12 }, message: "must be <= 1000000000000" }];
                      return false;
                    } else {
                      if (data2 < 0 || isNaN(data2)) {
                        validate679.errors = [{ instancePath: instancePath + "/value", keyword: "minimum", params: { comparison: ">=", limit: 0 }, message: "must be >= 0" }];
                        return false;
                      }
                    }
                  } else {
                    validate679.errors = [{ instancePath: instancePath + "/value", keyword: "type", params: { type: "number" }, message: "must be number" }];
                    return false;
                  }
                }
                var valid0 = _errs6 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.unit !== void 0) {
                  let data3 = data.unit;
                  const _errs8 = errors;
                  if (errors === _errs8) {
                    if (typeof data3 === "string") {
                      if (func2(data3) > 24) {
                        validate679.errors = [{ instancePath: instancePath + "/unit", keyword: "maxLength", params: { limit: 24 }, message: "must NOT have more than 24 characters" }];
                        return false;
                      } else {
                        if (func2(data3) < 1) {
                          validate679.errors = [{ instancePath: instancePath + "/unit", keyword: "minLength", params: { limit: 1 }, message: "must NOT have fewer than 1 characters" }];
                          return false;
                        } else {
                          if (!pattern4.test(data3)) {
                            validate679.errors = [{ instancePath: instancePath + "/unit", keyword: "pattern", params: { pattern: "^[^\\u0000-\\u001f\\u007f]+$" }, message: 'must match pattern "^[^\\u0000-\\u001f\\u007f]+$"' }];
                            return false;
                          }
                        }
                      }
                    } else {
                      validate679.errors = [{ instancePath: instancePath + "/unit", keyword: "type", params: { type: "string" }, message: "must be string" }];
                      return false;
                    }
                  }
                  var valid0 = _errs8 === errors;
                } else {
                  var valid0 = true;
                }
              }
            }
          }
        }
      }
    } else {
      validate679.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate679.errors = vErrors;
  return errors === 0;
}
function validate673(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.id === void 0 && (missing0 = "id") || data.attribute === void 0 && (missing0 = "attribute") || data.scope === void 0 && (missing0 = "scope") || data.requirement === void 0 && (missing0 = "requirement") || data.mechanisms === void 0 && (missing0 = "mechanisms") || data.implementation === void 0 && (missing0 = "implementation") || data.verification === void 0 && (missing0 = "verification") || data.decision === void 0 && (missing0 = "decision")) {
        validate673.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!func1.call(schema170.properties, key0)) {
            validate673.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.id !== void 0) {
            const _errs2 = errors;
            if (!validate53(data.id, { instancePath: instancePath + "/id", parentData: data, parentDataProperty: "id", rootData })) {
              vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
              errors = vErrors.length;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.attribute !== void 0) {
              const _errs3 = errors;
              if (!validate675(data.attribute, { instancePath: instancePath + "/attribute", parentData: data, parentDataProperty: "attribute", rootData })) {
                vErrors = vErrors === null ? validate675.errors : vErrors.concat(validate675.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.scope !== void 0) {
                const _errs4 = errors;
                if (!validate659(data.scope, { instancePath: instancePath + "/scope", parentData: data, parentDataProperty: "scope", rootData })) {
                  vErrors = vErrors === null ? validate659.errors : vErrors.concat(validate659.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.requirement !== void 0) {
                  const _errs5 = errors;
                  if (!validate420(data.requirement, { instancePath: instancePath + "/requirement", parentData: data, parentDataProperty: "requirement", rootData })) {
                    vErrors = vErrors === null ? validate420.errors : vErrors.concat(validate420.errors);
                    errors = vErrors.length;
                  }
                  var valid0 = _errs5 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.target !== void 0) {
                    const _errs6 = errors;
                    if (!validate679(data.target, { instancePath: instancePath + "/target", parentData: data, parentDataProperty: "target", rootData })) {
                      vErrors = vErrors === null ? validate679.errors : vErrors.concat(validate679.errors);
                      errors = vErrors.length;
                    }
                    var valid0 = _errs6 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.mechanisms !== void 0) {
                      let data5 = data.mechanisms;
                      const _errs7 = errors;
                      if (errors === _errs7) {
                        if (Array.isArray(data5)) {
                          if (data5.length > 10) {
                            validate673.errors = [{ instancePath: instancePath + "/mechanisms", keyword: "maxItems", params: { limit: 10 }, message: "must NOT have more than 10 items" }];
                            return false;
                          } else {
                            var valid1 = true;
                            const len0 = data5.length;
                            for (let i0 = 0; i0 < len0; i0++) {
                              const _errs9 = errors;
                              if (!validate420(data5[i0], { instancePath: instancePath + "/mechanisms/" + i0, parentData: data5, parentDataProperty: i0, rootData })) {
                                vErrors = vErrors === null ? validate420.errors : vErrors.concat(validate420.errors);
                                errors = vErrors.length;
                              }
                              var valid1 = _errs9 === errors;
                              if (!valid1) {
                                break;
                              }
                            }
                          }
                        } else {
                          validate673.errors = [{ instancePath: instancePath + "/mechanisms", keyword: "type", params: { type: "array" }, message: "must be array" }];
                          return false;
                        }
                      }
                      var valid0 = _errs7 === errors;
                    } else {
                      var valid0 = true;
                    }
                    if (valid0) {
                      if (data.implementation !== void 0) {
                        let data7 = data.implementation;
                        const _errs10 = errors;
                        if (errors === _errs10) {
                          if (Array.isArray(data7)) {
                            if (data7.length > 10) {
                              validate673.errors = [{ instancePath: instancePath + "/implementation", keyword: "maxItems", params: { limit: 10 }, message: "must NOT have more than 10 items" }];
                              return false;
                            } else {
                              var valid2 = true;
                              const len1 = data7.length;
                              for (let i1 = 0; i1 < len1; i1++) {
                                const _errs12 = errors;
                                if (!validate420(data7[i1], { instancePath: instancePath + "/implementation/" + i1, parentData: data7, parentDataProperty: i1, rootData })) {
                                  vErrors = vErrors === null ? validate420.errors : vErrors.concat(validate420.errors);
                                  errors = vErrors.length;
                                }
                                var valid2 = _errs12 === errors;
                                if (!valid2) {
                                  break;
                                }
                              }
                            }
                          } else {
                            validate673.errors = [{ instancePath: instancePath + "/implementation", keyword: "type", params: { type: "array" }, message: "must be array" }];
                            return false;
                          }
                        }
                        var valid0 = _errs10 === errors;
                      } else {
                        var valid0 = true;
                      }
                      if (valid0) {
                        if (data.verification !== void 0) {
                          let data9 = data.verification;
                          const _errs13 = errors;
                          if (errors === _errs13) {
                            if (Array.isArray(data9)) {
                              if (data9.length > 10) {
                                validate673.errors = [{ instancePath: instancePath + "/verification", keyword: "maxItems", params: { limit: 10 }, message: "must NOT have more than 10 items" }];
                                return false;
                              } else {
                                var valid3 = true;
                                const len2 = data9.length;
                                for (let i2 = 0; i2 < len2; i2++) {
                                  const _errs15 = errors;
                                  if (!validate420(data9[i2], { instancePath: instancePath + "/verification/" + i2, parentData: data9, parentDataProperty: i2, rootData })) {
                                    vErrors = vErrors === null ? validate420.errors : vErrors.concat(validate420.errors);
                                    errors = vErrors.length;
                                  }
                                  var valid3 = _errs15 === errors;
                                  if (!valid3) {
                                    break;
                                  }
                                }
                              }
                            } else {
                              validate673.errors = [{ instancePath: instancePath + "/verification", keyword: "type", params: { type: "array" }, message: "must be array" }];
                              return false;
                            }
                          }
                          var valid0 = _errs13 === errors;
                        } else {
                          var valid0 = true;
                        }
                        if (valid0) {
                          if (data.decision !== void 0) {
                            const _errs16 = errors;
                            if (!validate627(data.decision, { instancePath: instancePath + "/decision", parentData: data, parentDataProperty: "decision", rootData })) {
                              vErrors = vErrors === null ? validate627.errors : vErrors.concat(validate627.errors);
                              errors = vErrors.length;
                            }
                            var valid0 = _errs16 === errors;
                          } else {
                            var valid0 = true;
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate673.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate673.errors = vErrors;
  return errors === 0;
}
var schema173 = { "type": "object", "additionalProperties": false, "required": ["id", "title", "statement", "rationale", "status", "relatedIds"], "properties": { "id": { "$ref": "#/$defs/Id" }, "title": { "$ref": "#/$defs/DisplayName" }, "statement": { "$ref": "#/$defs/Description" }, "rationale": { "$ref": "#/$defs/Description" }, "status": { "type": "string", "enum": ["proposed", "accepted", "superseded"] }, "relatedIds": { "type": "array", "maxItems": 20, "items": { "$ref": "#/$defs/Id" } } } };
function validate686(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.id === void 0 && (missing0 = "id") || data.title === void 0 && (missing0 = "title") || data.statement === void 0 && (missing0 = "statement") || data.rationale === void 0 && (missing0 = "rationale") || data.status === void 0 && (missing0 = "status") || data.relatedIds === void 0 && (missing0 = "relatedIds")) {
        validate686.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "id" || key0 === "title" || key0 === "statement" || key0 === "rationale" || key0 === "status" || key0 === "relatedIds")) {
            validate686.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.id !== void 0) {
            const _errs2 = errors;
            if (!validate53(data.id, { instancePath: instancePath + "/id", parentData: data, parentDataProperty: "id", rootData })) {
              vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
              errors = vErrors.length;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.title !== void 0) {
              const _errs3 = errors;
              if (!validate55(data.title, { instancePath: instancePath + "/title", parentData: data, parentDataProperty: "title", rootData })) {
                vErrors = vErrors === null ? validate55.errors : vErrors.concat(validate55.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.statement !== void 0) {
                const _errs4 = errors;
                if (!validate57(data.statement, { instancePath: instancePath + "/statement", parentData: data, parentDataProperty: "statement", rootData })) {
                  vErrors = vErrors === null ? validate57.errors : vErrors.concat(validate57.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.rationale !== void 0) {
                  const _errs5 = errors;
                  if (!validate57(data.rationale, { instancePath: instancePath + "/rationale", parentData: data, parentDataProperty: "rationale", rootData })) {
                    vErrors = vErrors === null ? validate57.errors : vErrors.concat(validate57.errors);
                    errors = vErrors.length;
                  }
                  var valid0 = _errs5 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.status !== void 0) {
                    let data4 = data.status;
                    const _errs6 = errors;
                    if (typeof data4 !== "string") {
                      validate686.errors = [{ instancePath: instancePath + "/status", keyword: "type", params: { type: "string" }, message: "must be string" }];
                      return false;
                    }
                    if (!(data4 === "proposed" || data4 === "accepted" || data4 === "superseded")) {
                      validate686.errors = [{ instancePath: instancePath + "/status", keyword: "enum", params: { allowedValues: schema173.properties.status.enum }, message: "must be equal to one of the allowed values" }];
                      return false;
                    }
                    var valid0 = _errs6 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.relatedIds !== void 0) {
                      let data5 = data.relatedIds;
                      const _errs8 = errors;
                      if (errors === _errs8) {
                        if (Array.isArray(data5)) {
                          if (data5.length > 20) {
                            validate686.errors = [{ instancePath: instancePath + "/relatedIds", keyword: "maxItems", params: { limit: 20 }, message: "must NOT have more than 20 items" }];
                            return false;
                          } else {
                            var valid1 = true;
                            const len0 = data5.length;
                            for (let i0 = 0; i0 < len0; i0++) {
                              const _errs10 = errors;
                              if (!validate53(data5[i0], { instancePath: instancePath + "/relatedIds/" + i0, parentData: data5, parentDataProperty: i0, rootData })) {
                                vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                                errors = vErrors.length;
                              }
                              var valid1 = _errs10 === errors;
                              if (!valid1) {
                                break;
                              }
                            }
                          }
                        } else {
                          validate686.errors = [{ instancePath: instancePath + "/relatedIds", keyword: "type", params: { type: "array" }, message: "must be array" }];
                          return false;
                        }
                      }
                      var valid0 = _errs8 === errors;
                    } else {
                      var valid0 = true;
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate686.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate686.errors = vErrors;
  return errors === 0;
}
function validate693(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.id === void 0 && (missing0 = "id") || data.statement === void 0 && (missing0 = "statement")) {
        validate693.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "id" || key0 === "statement")) {
            validate693.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.id !== void 0) {
            const _errs2 = errors;
            if (!validate53(data.id, { instancePath: instancePath + "/id", parentData: data, parentDataProperty: "id", rootData })) {
              vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
              errors = vErrors.length;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.statement !== void 0) {
              const _errs3 = errors;
              if (!validate420(data.statement, { instancePath: instancePath + "/statement", parentData: data, parentDataProperty: "statement", rootData })) {
                vErrors = vErrors === null ? validate420.errors : vErrors.concat(validate420.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
          }
        }
      }
    } else {
      validate693.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate693.errors = vErrors;
  return errors === 0;
}
var schema175 = { "type": "object", "additionalProperties": false, "required": ["targetDecision", "environments", "services", "connections", "pipeline"], "properties": { "target": { "type": "string", "enum": ["azure", "aws", "gcp"] }, "targetDecision": { "$ref": "#/$defs/Decision" }, "environments": { "type": "array", "maxItems": 8, "items": { "$ref": "#/$defs/DeliveryEnvironment" } }, "services": { "type": "array", "maxItems": 100, "items": { "$ref": "#/$defs/CloudService" } }, "connections": { "type": "array", "maxItems": 300, "items": { "$ref": "#/$defs/CloudConnection" } }, "pipeline": { "$ref": "#/$defs/PipelineDesign" } } };
var schema176 = { "type": "object", "additionalProperties": false, "required": ["id", "name", "kind", "approval"], "properties": { "id": { "$ref": "#/$defs/Id" }, "name": { "$ref": "#/$defs/DisplayName" }, "kind": { "type": "string", "enum": ["development", "test", "staging", "production"] }, "approval": { "type": "string", "enum": ["none", "manual"] } } };
function validate700(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.id === void 0 && (missing0 = "id") || data.name === void 0 && (missing0 = "name") || data.kind === void 0 && (missing0 = "kind") || data.approval === void 0 && (missing0 = "approval")) {
        validate700.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "id" || key0 === "name" || key0 === "kind" || key0 === "approval")) {
            validate700.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.id !== void 0) {
            const _errs2 = errors;
            if (!validate53(data.id, { instancePath: instancePath + "/id", parentData: data, parentDataProperty: "id", rootData })) {
              vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
              errors = vErrors.length;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.name !== void 0) {
              const _errs3 = errors;
              if (!validate55(data.name, { instancePath: instancePath + "/name", parentData: data, parentDataProperty: "name", rootData })) {
                vErrors = vErrors === null ? validate55.errors : vErrors.concat(validate55.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.kind !== void 0) {
                let data2 = data.kind;
                const _errs4 = errors;
                if (typeof data2 !== "string") {
                  validate700.errors = [{ instancePath: instancePath + "/kind", keyword: "type", params: { type: "string" }, message: "must be string" }];
                  return false;
                }
                if (!(data2 === "development" || data2 === "test" || data2 === "staging" || data2 === "production")) {
                  validate700.errors = [{ instancePath: instancePath + "/kind", keyword: "enum", params: { allowedValues: schema176.properties.kind.enum }, message: "must be equal to one of the allowed values" }];
                  return false;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.approval !== void 0) {
                  let data3 = data.approval;
                  const _errs6 = errors;
                  if (typeof data3 !== "string") {
                    validate700.errors = [{ instancePath: instancePath + "/approval", keyword: "type", params: { type: "string" }, message: "must be string" }];
                    return false;
                  }
                  if (!(data3 === "none" || data3 === "manual")) {
                    validate700.errors = [{ instancePath: instancePath + "/approval", keyword: "enum", params: { allowedValues: schema176.properties.approval.enum }, message: "must be equal to one of the allowed values" }];
                    return false;
                  }
                  var valid0 = _errs6 === errors;
                } else {
                  var valid0 = true;
                }
              }
            }
          }
        }
      }
    } else {
      validate700.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate700.errors = vErrors;
  return errors === 0;
}
var schema177 = { "type": "object", "additionalProperties": false, "required": ["id", "decision", "nodeIds", "environments"], "properties": { "id": { "$ref": "#/$defs/Id" }, "name": { "$ref": "#/$defs/DisplayName" }, "mappingId": { "$ref": "#/$defs/CatalogKey" }, "customService": { "$ref": "#/$defs/DisplayName" }, "decision": { "$ref": "#/$defs/Decision" }, "nodeIds": { "type": "array", "maxItems": 100, "items": { "$ref": "#/$defs/Id" } }, "scaling": { "$ref": "#/$defs/HostingScaling" }, "ingress": { "type": "string", "enum": ["external", "internal", "none"] }, "notes": { "$ref": "#/$defs/Description" }, "groupId": { "$ref": "#/$defs/Id" }, "color": { "$ref": "#/$defs/ColorToken" }, "style": { "$ref": "#/$defs/LabelStyle" }, "environments": { "type": "array", "maxItems": 8, "items": { "$ref": "#/$defs/ServiceEnvironment" } } } };
function validate711(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.minReplicas === void 0 && (missing0 = "minReplicas") || data.maxReplicas === void 0 && (missing0 = "maxReplicas")) {
        validate711.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "minReplicas" || key0 === "maxReplicas")) {
            validate711.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.minReplicas !== void 0) {
            let data0 = data.minReplicas;
            const _errs2 = errors;
            if (!(typeof data0 == "number" && (!(data0 % 1) && !isNaN(data0)) && isFinite(data0))) {
              validate711.errors = [{ instancePath: instancePath + "/minReplicas", keyword: "type", params: { type: "integer" }, message: "must be integer" }];
              return false;
            }
            if (errors === _errs2) {
              if (typeof data0 == "number" && isFinite(data0)) {
                if (data0 > 1e3 || isNaN(data0)) {
                  validate711.errors = [{ instancePath: instancePath + "/minReplicas", keyword: "maximum", params: { comparison: "<=", limit: 1e3 }, message: "must be <= 1000" }];
                  return false;
                } else {
                  if (data0 < 0 || isNaN(data0)) {
                    validate711.errors = [{ instancePath: instancePath + "/minReplicas", keyword: "minimum", params: { comparison: ">=", limit: 0 }, message: "must be >= 0" }];
                    return false;
                  }
                }
              }
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.maxReplicas !== void 0) {
              let data1 = data.maxReplicas;
              const _errs4 = errors;
              if (!(typeof data1 == "number" && (!(data1 % 1) && !isNaN(data1)) && isFinite(data1))) {
                validate711.errors = [{ instancePath: instancePath + "/maxReplicas", keyword: "type", params: { type: "integer" }, message: "must be integer" }];
                return false;
              }
              if (errors === _errs4) {
                if (typeof data1 == "number" && isFinite(data1)) {
                  if (data1 > 1e3 || isNaN(data1)) {
                    validate711.errors = [{ instancePath: instancePath + "/maxReplicas", keyword: "maximum", params: { comparison: "<=", limit: 1e3 }, message: "must be <= 1000" }];
                    return false;
                  } else {
                    if (data1 < 1 || isNaN(data1)) {
                      validate711.errors = [{ instancePath: instancePath + "/maxReplicas", keyword: "minimum", params: { comparison: ">=", limit: 1 }, message: "must be >= 1" }];
                      return false;
                    }
                  }
                }
              }
              var valid0 = _errs4 === errors;
            } else {
              var valid0 = true;
            }
          }
        }
      }
    } else {
      validate711.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate711.errors = vErrors;
  return errors === 0;
}
function validate717(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.environmentId === void 0 && (missing0 = "environmentId") || data.used === void 0 && (missing0 = "used")) {
        validate717.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "environmentId" || key0 === "used" || key0 === "size" || key0 === "scaling")) {
            validate717.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.environmentId !== void 0) {
            const _errs2 = errors;
            if (!validate53(data.environmentId, { instancePath: instancePath + "/environmentId", parentData: data, parentDataProperty: "environmentId", rootData })) {
              vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
              errors = vErrors.length;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.used !== void 0) {
              const _errs3 = errors;
              if (typeof data.used !== "boolean") {
                validate717.errors = [{ instancePath: instancePath + "/used", keyword: "type", params: { type: "boolean" }, message: "must be boolean" }];
                return false;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.size !== void 0) {
                const _errs5 = errors;
                if (!validate55(data.size, { instancePath: instancePath + "/size", parentData: data, parentDataProperty: "size", rootData })) {
                  vErrors = vErrors === null ? validate55.errors : vErrors.concat(validate55.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs5 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.scaling !== void 0) {
                  const _errs6 = errors;
                  if (!validate711(data.scaling, { instancePath: instancePath + "/scaling", parentData: data, parentDataProperty: "scaling", rootData })) {
                    vErrors = vErrors === null ? validate711.errors : vErrors.concat(validate711.errors);
                    errors = vErrors.length;
                  }
                  var valid0 = _errs6 === errors;
                } else {
                  var valid0 = true;
                }
              }
            }
          }
        }
      }
    } else {
      validate717.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate717.errors = vErrors;
  return errors === 0;
}
function validate704(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.id === void 0 && (missing0 = "id") || data.decision === void 0 && (missing0 = "decision") || data.nodeIds === void 0 && (missing0 = "nodeIds") || data.environments === void 0 && (missing0 = "environments")) {
        validate704.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!func1.call(schema177.properties, key0)) {
            validate704.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.id !== void 0) {
            const _errs2 = errors;
            if (!validate53(data.id, { instancePath: instancePath + "/id", parentData: data, parentDataProperty: "id", rootData })) {
              vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
              errors = vErrors.length;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.name !== void 0) {
              const _errs3 = errors;
              if (!validate55(data.name, { instancePath: instancePath + "/name", parentData: data, parentDataProperty: "name", rootData })) {
                vErrors = vErrors === null ? validate55.errors : vErrors.concat(validate55.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.mappingId !== void 0) {
                const _errs4 = errors;
                if (!validate603(data.mappingId, { instancePath: instancePath + "/mappingId", parentData: data, parentDataProperty: "mappingId", rootData })) {
                  vErrors = vErrors === null ? validate603.errors : vErrors.concat(validate603.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.customService !== void 0) {
                  const _errs5 = errors;
                  if (!validate55(data.customService, { instancePath: instancePath + "/customService", parentData: data, parentDataProperty: "customService", rootData })) {
                    vErrors = vErrors === null ? validate55.errors : vErrors.concat(validate55.errors);
                    errors = vErrors.length;
                  }
                  var valid0 = _errs5 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.decision !== void 0) {
                    const _errs6 = errors;
                    if (!validate627(data.decision, { instancePath: instancePath + "/decision", parentData: data, parentDataProperty: "decision", rootData })) {
                      vErrors = vErrors === null ? validate627.errors : vErrors.concat(validate627.errors);
                      errors = vErrors.length;
                    }
                    var valid0 = _errs6 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.nodeIds !== void 0) {
                      let data5 = data.nodeIds;
                      const _errs7 = errors;
                      if (errors === _errs7) {
                        if (Array.isArray(data5)) {
                          if (data5.length > 100) {
                            validate704.errors = [{ instancePath: instancePath + "/nodeIds", keyword: "maxItems", params: { limit: 100 }, message: "must NOT have more than 100 items" }];
                            return false;
                          } else {
                            var valid1 = true;
                            const len0 = data5.length;
                            for (let i0 = 0; i0 < len0; i0++) {
                              const _errs9 = errors;
                              if (!validate53(data5[i0], { instancePath: instancePath + "/nodeIds/" + i0, parentData: data5, parentDataProperty: i0, rootData })) {
                                vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                                errors = vErrors.length;
                              }
                              var valid1 = _errs9 === errors;
                              if (!valid1) {
                                break;
                              }
                            }
                          }
                        } else {
                          validate704.errors = [{ instancePath: instancePath + "/nodeIds", keyword: "type", params: { type: "array" }, message: "must be array" }];
                          return false;
                        }
                      }
                      var valid0 = _errs7 === errors;
                    } else {
                      var valid0 = true;
                    }
                    if (valid0) {
                      if (data.scaling !== void 0) {
                        const _errs10 = errors;
                        if (!validate711(data.scaling, { instancePath: instancePath + "/scaling", parentData: data, parentDataProperty: "scaling", rootData })) {
                          vErrors = vErrors === null ? validate711.errors : vErrors.concat(validate711.errors);
                          errors = vErrors.length;
                        }
                        var valid0 = _errs10 === errors;
                      } else {
                        var valid0 = true;
                      }
                      if (valid0) {
                        if (data.ingress !== void 0) {
                          let data8 = data.ingress;
                          const _errs11 = errors;
                          if (typeof data8 !== "string") {
                            validate704.errors = [{ instancePath: instancePath + "/ingress", keyword: "type", params: { type: "string" }, message: "must be string" }];
                            return false;
                          }
                          if (!(data8 === "external" || data8 === "internal" || data8 === "none")) {
                            validate704.errors = [{ instancePath: instancePath + "/ingress", keyword: "enum", params: { allowedValues: schema177.properties.ingress.enum }, message: "must be equal to one of the allowed values" }];
                            return false;
                          }
                          var valid0 = _errs11 === errors;
                        } else {
                          var valid0 = true;
                        }
                        if (valid0) {
                          if (data.notes !== void 0) {
                            const _errs13 = errors;
                            if (!validate57(data.notes, { instancePath: instancePath + "/notes", parentData: data, parentDataProperty: "notes", rootData })) {
                              vErrors = vErrors === null ? validate57.errors : vErrors.concat(validate57.errors);
                              errors = vErrors.length;
                            }
                            var valid0 = _errs13 === errors;
                          } else {
                            var valid0 = true;
                          }
                          if (valid0) {
                            if (data.groupId !== void 0) {
                              const _errs14 = errors;
                              if (!validate53(data.groupId, { instancePath: instancePath + "/groupId", parentData: data, parentDataProperty: "groupId", rootData })) {
                                vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                                errors = vErrors.length;
                              }
                              var valid0 = _errs14 === errors;
                            } else {
                              var valid0 = true;
                            }
                            if (valid0) {
                              if (data.color !== void 0) {
                                const _errs15 = errors;
                                if (!validate76(data.color, { instancePath: instancePath + "/color", parentData: data, parentDataProperty: "color", rootData })) {
                                  vErrors = vErrors === null ? validate76.errors : vErrors.concat(validate76.errors);
                                  errors = vErrors.length;
                                }
                                var valid0 = _errs15 === errors;
                              } else {
                                var valid0 = true;
                              }
                              if (valid0) {
                                if (data.style !== void 0) {
                                  const _errs16 = errors;
                                  if (!validate78(data.style, { instancePath: instancePath + "/style", parentData: data, parentDataProperty: "style", rootData })) {
                                    vErrors = vErrors === null ? validate78.errors : vErrors.concat(validate78.errors);
                                    errors = vErrors.length;
                                  }
                                  var valid0 = _errs16 === errors;
                                } else {
                                  var valid0 = true;
                                }
                                if (valid0) {
                                  if (data.environments !== void 0) {
                                    let data13 = data.environments;
                                    const _errs17 = errors;
                                    if (errors === _errs17) {
                                      if (Array.isArray(data13)) {
                                        if (data13.length > 8) {
                                          validate704.errors = [{ instancePath: instancePath + "/environments", keyword: "maxItems", params: { limit: 8 }, message: "must NOT have more than 8 items" }];
                                          return false;
                                        } else {
                                          var valid2 = true;
                                          const len1 = data13.length;
                                          for (let i1 = 0; i1 < len1; i1++) {
                                            const _errs19 = errors;
                                            if (!validate717(data13[i1], { instancePath: instancePath + "/environments/" + i1, parentData: data13, parentDataProperty: i1, rootData })) {
                                              vErrors = vErrors === null ? validate717.errors : vErrors.concat(validate717.errors);
                                              errors = vErrors.length;
                                            }
                                            var valid2 = _errs19 === errors;
                                            if (!valid2) {
                                              break;
                                            }
                                          }
                                        }
                                      } else {
                                        validate704.errors = [{ instancePath: instancePath + "/environments", keyword: "type", params: { type: "array" }, message: "must be array" }];
                                        return false;
                                      }
                                    }
                                    var valid0 = _errs17 === errors;
                                  } else {
                                    var valid0 = true;
                                  }
                                }
                              }
                            }
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate704.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate704.errors = vErrors;
  return errors === 0;
}
function validate723(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.id === void 0 && (missing0 = "id") || data.from === void 0 && (missing0 = "from") || data.to === void 0 && (missing0 = "to")) {
        validate723.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "id" || key0 === "from" || key0 === "to" || key0 === "label")) {
            validate723.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.id !== void 0) {
            const _errs2 = errors;
            if (!validate53(data.id, { instancePath: instancePath + "/id", parentData: data, parentDataProperty: "id", rootData })) {
              vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
              errors = vErrors.length;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.from !== void 0) {
              const _errs3 = errors;
              if (!validate53(data.from, { instancePath: instancePath + "/from", parentData: data, parentDataProperty: "from", rootData })) {
                vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.to !== void 0) {
                const _errs4 = errors;
                if (!validate53(data.to, { instancePath: instancePath + "/to", parentData: data, parentDataProperty: "to", rootData })) {
                  vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.label !== void 0) {
                  const _errs5 = errors;
                  if (!validate55(data.label, { instancePath: instancePath + "/label", parentData: data, parentDataProperty: "label", rootData })) {
                    vErrors = vErrors === null ? validate55.errors : vErrors.concat(validate55.errors);
                    errors = vErrors.length;
                  }
                  var valid0 = _errs5 === errors;
                } else {
                  var valid0 = true;
                }
              }
            }
          }
        }
      }
    } else {
      validate723.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate723.errors = vErrors;
  return errors === 0;
}
var schema181 = { "type": "object", "additionalProperties": false, "required": ["platformDecision", "stages"], "properties": { "platform": { "type": "string", "enum": ["github-actions"] }, "customPlatform": { "$ref": "#/$defs/DisplayName" }, "platformDecision": { "$ref": "#/$defs/Decision" }, "triggers": { "type": "array", "maxItems": 5, "items": { "$ref": "#/$defs/PipelineTrigger" } }, "stages": { "type": "array", "maxItems": 30, "items": { "$ref": "#/$defs/PipelineStage" } } } };
var schema183 = { "type": "string", "enum": ["change-proposed", "branch-updated", "tag-created", "schedule", "manual"] };
function validate733(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (typeof data !== "string") {
    validate733.errors = [{ instancePath, keyword: "type", params: { type: "string" }, message: "must be string" }];
    return false;
  }
  if (!(data === "change-proposed" || data === "branch-updated" || data === "tag-created" || data === "schedule" || data === "manual")) {
    validate733.errors = [{ instancePath, keyword: "enum", params: { allowedValues: schema183.enum }, message: "must be equal to one of the allowed values" }];
    return false;
  }
  validate733.errors = vErrors;
  return errors === 0;
}
var pattern21 = new RegExp("^[A-Za-z0-9_*][A-Za-z0-9._/*+-]*$", "u");
function validate735(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (typeof data === "string") {
      if (func2(data) > 100) {
        validate735.errors = [{ instancePath, keyword: "maxLength", params: { limit: 100 }, message: "must NOT have more than 100 characters" }];
        return false;
      } else {
        if (func2(data) < 1) {
          validate735.errors = [{ instancePath, keyword: "minLength", params: { limit: 1 }, message: "must NOT have fewer than 1 characters" }];
          return false;
        } else {
          if (!pattern21.test(data)) {
            validate735.errors = [{ instancePath, keyword: "pattern", params: { pattern: "^[A-Za-z0-9_*][A-Za-z0-9._/*+-]*$" }, message: 'must match pattern "^[A-Za-z0-9_*][A-Za-z0-9._/*+-]*$"' }];
            return false;
          }
        }
      }
    } else {
      validate735.errors = [{ instancePath, keyword: "type", params: { type: "string" }, message: "must be string" }];
      return false;
    }
  }
  validate735.errors = vErrors;
  return errors === 0;
}
var pattern22 = new RegExp("^[0-9*,/-]+( [0-9*,/-]+){4}$", "u");
function validate732(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.kind === void 0 && (missing0 = "kind")) {
        validate732.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "kind" || key0 === "branches" || key0 === "tags" || key0 === "schedule")) {
            validate732.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.kind !== void 0) {
            const _errs2 = errors;
            if (!validate733(data.kind, { instancePath: instancePath + "/kind", parentData: data, parentDataProperty: "kind", rootData })) {
              vErrors = vErrors === null ? validate733.errors : vErrors.concat(validate733.errors);
              errors = vErrors.length;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.branches !== void 0) {
              let data1 = data.branches;
              const _errs3 = errors;
              if (errors === _errs3) {
                if (Array.isArray(data1)) {
                  if (data1.length > 10) {
                    validate732.errors = [{ instancePath: instancePath + "/branches", keyword: "maxItems", params: { limit: 10 }, message: "must NOT have more than 10 items" }];
                    return false;
                  } else {
                    if (data1.length < 1) {
                      validate732.errors = [{ instancePath: instancePath + "/branches", keyword: "minItems", params: { limit: 1 }, message: "must NOT have fewer than 1 items" }];
                      return false;
                    } else {
                      var valid1 = true;
                      const len0 = data1.length;
                      for (let i0 = 0; i0 < len0; i0++) {
                        const _errs5 = errors;
                        if (!validate735(data1[i0], { instancePath: instancePath + "/branches/" + i0, parentData: data1, parentDataProperty: i0, rootData })) {
                          vErrors = vErrors === null ? validate735.errors : vErrors.concat(validate735.errors);
                          errors = vErrors.length;
                        }
                        var valid1 = _errs5 === errors;
                        if (!valid1) {
                          break;
                        }
                      }
                    }
                  }
                } else {
                  validate732.errors = [{ instancePath: instancePath + "/branches", keyword: "type", params: { type: "array" }, message: "must be array" }];
                  return false;
                }
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.tags !== void 0) {
                let data3 = data.tags;
                const _errs6 = errors;
                if (errors === _errs6) {
                  if (Array.isArray(data3)) {
                    if (data3.length > 10) {
                      validate732.errors = [{ instancePath: instancePath + "/tags", keyword: "maxItems", params: { limit: 10 }, message: "must NOT have more than 10 items" }];
                      return false;
                    } else {
                      if (data3.length < 1) {
                        validate732.errors = [{ instancePath: instancePath + "/tags", keyword: "minItems", params: { limit: 1 }, message: "must NOT have fewer than 1 items" }];
                        return false;
                      } else {
                        var valid2 = true;
                        const len1 = data3.length;
                        for (let i1 = 0; i1 < len1; i1++) {
                          const _errs8 = errors;
                          if (!validate735(data3[i1], { instancePath: instancePath + "/tags/" + i1, parentData: data3, parentDataProperty: i1, rootData })) {
                            vErrors = vErrors === null ? validate735.errors : vErrors.concat(validate735.errors);
                            errors = vErrors.length;
                          }
                          var valid2 = _errs8 === errors;
                          if (!valid2) {
                            break;
                          }
                        }
                      }
                    }
                  } else {
                    validate732.errors = [{ instancePath: instancePath + "/tags", keyword: "type", params: { type: "array" }, message: "must be array" }];
                    return false;
                  }
                }
                var valid0 = _errs6 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.schedule !== void 0) {
                  let data5 = data.schedule;
                  const _errs9 = errors;
                  if (errors === _errs9) {
                    if (typeof data5 === "string") {
                      if (func2(data5) > 100) {
                        validate732.errors = [{ instancePath: instancePath + "/schedule", keyword: "maxLength", params: { limit: 100 }, message: "must NOT have more than 100 characters" }];
                        return false;
                      } else {
                        if (!pattern22.test(data5)) {
                          validate732.errors = [{ instancePath: instancePath + "/schedule", keyword: "pattern", params: { pattern: "^[0-9*,/-]+( [0-9*,/-]+){4}$" }, message: 'must match pattern "^[0-9*,/-]+( [0-9*,/-]+){4}$"' }];
                          return false;
                        }
                      }
                    } else {
                      validate732.errors = [{ instancePath: instancePath + "/schedule", keyword: "type", params: { type: "string" }, message: "must be string" }];
                      return false;
                    }
                  }
                  var valid0 = _errs9 === errors;
                } else {
                  var valid0 = true;
                }
              }
            }
          }
        }
      }
    } else {
      validate732.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate732.errors = vErrors;
  return errors === 0;
}
var schema185 = { "type": "object", "additionalProperties": false, "required": ["id", "name", "kind", "dependsOn", "steps"], "properties": { "id": { "$ref": "#/$defs/Id" }, "name": { "$ref": "#/$defs/DisplayName" }, "kind": { "type": "string", "enum": ["build", "test", "scan", "deploy", "custom"] }, "dependsOn": { "type": "array", "maxItems": 30, "items": { "$ref": "#/$defs/Id" } }, "environmentId": { "$ref": "#/$defs/Id" }, "runsOn": { "type": "array", "minItems": 1, "maxItems": 5, "items": { "$ref": "#/$defs/PipelineTriggerKind" } }, "runWhen": { "type": "string", "enum": ["failure", "always"] }, "groupId": { "$ref": "#/$defs/Id" }, "color": { "$ref": "#/$defs/ColorToken" }, "style": { "$ref": "#/$defs/LabelStyle" }, "steps": { "type": "array", "maxItems": 20, "items": { "$ref": "#/$defs/PipelineStep" } } } };
var schema186 = { "type": "object", "additionalProperties": false, "required": ["id", "action"], "properties": { "id": { "$ref": "#/$defs/Id" }, "action": { "$ref": "#/$defs/CatalogKey" }, "tool": { "type": "string", "enum": ["npm", "pnpm", "pip", "uv", "maven", "gradle"] }, "nodeId": { "$ref": "#/$defs/Id" }, "name": { "$ref": "#/$defs/DisplayName" }, "command": { "type": "string", "minLength": 1, "maxLength": 500, "pattern": "^[^\\u0000-\\u001f\\u007f]+$" }, "notes": { "$ref": "#/$defs/Description" } } };
function validate748(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.id === void 0 && (missing0 = "id") || data.action === void 0 && (missing0 = "action")) {
        validate748.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "id" || key0 === "action" || key0 === "tool" || key0 === "nodeId" || key0 === "name" || key0 === "command" || key0 === "notes")) {
            validate748.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.id !== void 0) {
            const _errs2 = errors;
            if (!validate53(data.id, { instancePath: instancePath + "/id", parentData: data, parentDataProperty: "id", rootData })) {
              vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
              errors = vErrors.length;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.action !== void 0) {
              const _errs3 = errors;
              if (!validate603(data.action, { instancePath: instancePath + "/action", parentData: data, parentDataProperty: "action", rootData })) {
                vErrors = vErrors === null ? validate603.errors : vErrors.concat(validate603.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.tool !== void 0) {
                let data2 = data.tool;
                const _errs4 = errors;
                if (typeof data2 !== "string") {
                  validate748.errors = [{ instancePath: instancePath + "/tool", keyword: "type", params: { type: "string" }, message: "must be string" }];
                  return false;
                }
                if (!(data2 === "npm" || data2 === "pnpm" || data2 === "pip" || data2 === "uv" || data2 === "maven" || data2 === "gradle")) {
                  validate748.errors = [{ instancePath: instancePath + "/tool", keyword: "enum", params: { allowedValues: schema186.properties.tool.enum }, message: "must be equal to one of the allowed values" }];
                  return false;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.nodeId !== void 0) {
                  const _errs6 = errors;
                  if (!validate53(data.nodeId, { instancePath: instancePath + "/nodeId", parentData: data, parentDataProperty: "nodeId", rootData })) {
                    vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                    errors = vErrors.length;
                  }
                  var valid0 = _errs6 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.name !== void 0) {
                    const _errs7 = errors;
                    if (!validate55(data.name, { instancePath: instancePath + "/name", parentData: data, parentDataProperty: "name", rootData })) {
                      vErrors = vErrors === null ? validate55.errors : vErrors.concat(validate55.errors);
                      errors = vErrors.length;
                    }
                    var valid0 = _errs7 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.command !== void 0) {
                      let data5 = data.command;
                      const _errs8 = errors;
                      if (errors === _errs8) {
                        if (typeof data5 === "string") {
                          if (func2(data5) > 500) {
                            validate748.errors = [{ instancePath: instancePath + "/command", keyword: "maxLength", params: { limit: 500 }, message: "must NOT have more than 500 characters" }];
                            return false;
                          } else {
                            if (func2(data5) < 1) {
                              validate748.errors = [{ instancePath: instancePath + "/command", keyword: "minLength", params: { limit: 1 }, message: "must NOT have fewer than 1 characters" }];
                              return false;
                            } else {
                              if (!pattern4.test(data5)) {
                                validate748.errors = [{ instancePath: instancePath + "/command", keyword: "pattern", params: { pattern: "^[^\\u0000-\\u001f\\u007f]+$" }, message: 'must match pattern "^[^\\u0000-\\u001f\\u007f]+$"' }];
                                return false;
                              }
                            }
                          }
                        } else {
                          validate748.errors = [{ instancePath: instancePath + "/command", keyword: "type", params: { type: "string" }, message: "must be string" }];
                          return false;
                        }
                      }
                      var valid0 = _errs8 === errors;
                    } else {
                      var valid0 = true;
                    }
                    if (valid0) {
                      if (data.notes !== void 0) {
                        const _errs10 = errors;
                        if (!validate57(data.notes, { instancePath: instancePath + "/notes", parentData: data, parentDataProperty: "notes", rootData })) {
                          vErrors = vErrors === null ? validate57.errors : vErrors.concat(validate57.errors);
                          errors = vErrors.length;
                        }
                        var valid0 = _errs10 === errors;
                      } else {
                        var valid0 = true;
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate748.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate748.errors = vErrors;
  return errors === 0;
}
function validate739(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.id === void 0 && (missing0 = "id") || data.name === void 0 && (missing0 = "name") || data.kind === void 0 && (missing0 = "kind") || data.dependsOn === void 0 && (missing0 = "dependsOn") || data.steps === void 0 && (missing0 = "steps")) {
        validate739.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!func1.call(schema185.properties, key0)) {
            validate739.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.id !== void 0) {
            const _errs2 = errors;
            if (!validate53(data.id, { instancePath: instancePath + "/id", parentData: data, parentDataProperty: "id", rootData })) {
              vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
              errors = vErrors.length;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.name !== void 0) {
              const _errs3 = errors;
              if (!validate55(data.name, { instancePath: instancePath + "/name", parentData: data, parentDataProperty: "name", rootData })) {
                vErrors = vErrors === null ? validate55.errors : vErrors.concat(validate55.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.kind !== void 0) {
                let data2 = data.kind;
                const _errs4 = errors;
                if (typeof data2 !== "string") {
                  validate739.errors = [{ instancePath: instancePath + "/kind", keyword: "type", params: { type: "string" }, message: "must be string" }];
                  return false;
                }
                if (!(data2 === "build" || data2 === "test" || data2 === "scan" || data2 === "deploy" || data2 === "custom")) {
                  validate739.errors = [{ instancePath: instancePath + "/kind", keyword: "enum", params: { allowedValues: schema185.properties.kind.enum }, message: "must be equal to one of the allowed values" }];
                  return false;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.dependsOn !== void 0) {
                  let data3 = data.dependsOn;
                  const _errs6 = errors;
                  if (errors === _errs6) {
                    if (Array.isArray(data3)) {
                      if (data3.length > 30) {
                        validate739.errors = [{ instancePath: instancePath + "/dependsOn", keyword: "maxItems", params: { limit: 30 }, message: "must NOT have more than 30 items" }];
                        return false;
                      } else {
                        var valid1 = true;
                        const len0 = data3.length;
                        for (let i0 = 0; i0 < len0; i0++) {
                          const _errs8 = errors;
                          if (!validate53(data3[i0], { instancePath: instancePath + "/dependsOn/" + i0, parentData: data3, parentDataProperty: i0, rootData })) {
                            vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                            errors = vErrors.length;
                          }
                          var valid1 = _errs8 === errors;
                          if (!valid1) {
                            break;
                          }
                        }
                      }
                    } else {
                      validate739.errors = [{ instancePath: instancePath + "/dependsOn", keyword: "type", params: { type: "array" }, message: "must be array" }];
                      return false;
                    }
                  }
                  var valid0 = _errs6 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.environmentId !== void 0) {
                    const _errs9 = errors;
                    if (!validate53(data.environmentId, { instancePath: instancePath + "/environmentId", parentData: data, parentDataProperty: "environmentId", rootData })) {
                      vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                      errors = vErrors.length;
                    }
                    var valid0 = _errs9 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.runsOn !== void 0) {
                      let data6 = data.runsOn;
                      const _errs10 = errors;
                      if (errors === _errs10) {
                        if (Array.isArray(data6)) {
                          if (data6.length > 5) {
                            validate739.errors = [{ instancePath: instancePath + "/runsOn", keyword: "maxItems", params: { limit: 5 }, message: "must NOT have more than 5 items" }];
                            return false;
                          } else {
                            if (data6.length < 1) {
                              validate739.errors = [{ instancePath: instancePath + "/runsOn", keyword: "minItems", params: { limit: 1 }, message: "must NOT have fewer than 1 items" }];
                              return false;
                            } else {
                              var valid2 = true;
                              const len1 = data6.length;
                              for (let i1 = 0; i1 < len1; i1++) {
                                const _errs12 = errors;
                                if (!validate733(data6[i1], { instancePath: instancePath + "/runsOn/" + i1, parentData: data6, parentDataProperty: i1, rootData })) {
                                  vErrors = vErrors === null ? validate733.errors : vErrors.concat(validate733.errors);
                                  errors = vErrors.length;
                                }
                                var valid2 = _errs12 === errors;
                                if (!valid2) {
                                  break;
                                }
                              }
                            }
                          }
                        } else {
                          validate739.errors = [{ instancePath: instancePath + "/runsOn", keyword: "type", params: { type: "array" }, message: "must be array" }];
                          return false;
                        }
                      }
                      var valid0 = _errs10 === errors;
                    } else {
                      var valid0 = true;
                    }
                    if (valid0) {
                      if (data.runWhen !== void 0) {
                        let data8 = data.runWhen;
                        const _errs13 = errors;
                        if (typeof data8 !== "string") {
                          validate739.errors = [{ instancePath: instancePath + "/runWhen", keyword: "type", params: { type: "string" }, message: "must be string" }];
                          return false;
                        }
                        if (!(data8 === "failure" || data8 === "always")) {
                          validate739.errors = [{ instancePath: instancePath + "/runWhen", keyword: "enum", params: { allowedValues: schema185.properties.runWhen.enum }, message: "must be equal to one of the allowed values" }];
                          return false;
                        }
                        var valid0 = _errs13 === errors;
                      } else {
                        var valid0 = true;
                      }
                      if (valid0) {
                        if (data.groupId !== void 0) {
                          const _errs15 = errors;
                          if (!validate53(data.groupId, { instancePath: instancePath + "/groupId", parentData: data, parentDataProperty: "groupId", rootData })) {
                            vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                            errors = vErrors.length;
                          }
                          var valid0 = _errs15 === errors;
                        } else {
                          var valid0 = true;
                        }
                        if (valid0) {
                          if (data.color !== void 0) {
                            const _errs16 = errors;
                            if (!validate76(data.color, { instancePath: instancePath + "/color", parentData: data, parentDataProperty: "color", rootData })) {
                              vErrors = vErrors === null ? validate76.errors : vErrors.concat(validate76.errors);
                              errors = vErrors.length;
                            }
                            var valid0 = _errs16 === errors;
                          } else {
                            var valid0 = true;
                          }
                          if (valid0) {
                            if (data.style !== void 0) {
                              const _errs17 = errors;
                              if (!validate78(data.style, { instancePath: instancePath + "/style", parentData: data, parentDataProperty: "style", rootData })) {
                                vErrors = vErrors === null ? validate78.errors : vErrors.concat(validate78.errors);
                                errors = vErrors.length;
                              }
                              var valid0 = _errs17 === errors;
                            } else {
                              var valid0 = true;
                            }
                            if (valid0) {
                              if (data.steps !== void 0) {
                                let data12 = data.steps;
                                const _errs18 = errors;
                                if (errors === _errs18) {
                                  if (Array.isArray(data12)) {
                                    if (data12.length > 20) {
                                      validate739.errors = [{ instancePath: instancePath + "/steps", keyword: "maxItems", params: { limit: 20 }, message: "must NOT have more than 20 items" }];
                                      return false;
                                    } else {
                                      var valid3 = true;
                                      const len2 = data12.length;
                                      for (let i2 = 0; i2 < len2; i2++) {
                                        const _errs20 = errors;
                                        if (!validate748(data12[i2], { instancePath: instancePath + "/steps/" + i2, parentData: data12, parentDataProperty: i2, rootData })) {
                                          vErrors = vErrors === null ? validate748.errors : vErrors.concat(validate748.errors);
                                          errors = vErrors.length;
                                        }
                                        var valid3 = _errs20 === errors;
                                        if (!valid3) {
                                          break;
                                        }
                                      }
                                    }
                                  } else {
                                    validate739.errors = [{ instancePath: instancePath + "/steps", keyword: "type", params: { type: "array" }, message: "must be array" }];
                                    return false;
                                  }
                                }
                                var valid0 = _errs18 === errors;
                              } else {
                                var valid0 = true;
                              }
                            }
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate739.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate739.errors = vErrors;
  return errors === 0;
}
function validate729(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.platformDecision === void 0 && (missing0 = "platformDecision") || data.stages === void 0 && (missing0 = "stages")) {
        validate729.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "platform" || key0 === "customPlatform" || key0 === "platformDecision" || key0 === "triggers" || key0 === "stages")) {
            validate729.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.platform !== void 0) {
            let data0 = data.platform;
            const _errs2 = errors;
            if (typeof data0 !== "string") {
              validate729.errors = [{ instancePath: instancePath + "/platform", keyword: "type", params: { type: "string" }, message: "must be string" }];
              return false;
            }
            if (!(data0 === "github-actions")) {
              validate729.errors = [{ instancePath: instancePath + "/platform", keyword: "enum", params: { allowedValues: schema181.properties.platform.enum }, message: "must be equal to one of the allowed values" }];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.customPlatform !== void 0) {
              const _errs4 = errors;
              if (!validate55(data.customPlatform, { instancePath: instancePath + "/customPlatform", parentData: data, parentDataProperty: "customPlatform", rootData })) {
                vErrors = vErrors === null ? validate55.errors : vErrors.concat(validate55.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs4 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.platformDecision !== void 0) {
                const _errs5 = errors;
                if (!validate627(data.platformDecision, { instancePath: instancePath + "/platformDecision", parentData: data, parentDataProperty: "platformDecision", rootData })) {
                  vErrors = vErrors === null ? validate627.errors : vErrors.concat(validate627.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs5 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.triggers !== void 0) {
                  let data3 = data.triggers;
                  const _errs6 = errors;
                  if (errors === _errs6) {
                    if (Array.isArray(data3)) {
                      if (data3.length > 5) {
                        validate729.errors = [{ instancePath: instancePath + "/triggers", keyword: "maxItems", params: { limit: 5 }, message: "must NOT have more than 5 items" }];
                        return false;
                      } else {
                        var valid1 = true;
                        const len0 = data3.length;
                        for (let i0 = 0; i0 < len0; i0++) {
                          const _errs8 = errors;
                          if (!validate732(data3[i0], { instancePath: instancePath + "/triggers/" + i0, parentData: data3, parentDataProperty: i0, rootData })) {
                            vErrors = vErrors === null ? validate732.errors : vErrors.concat(validate732.errors);
                            errors = vErrors.length;
                          }
                          var valid1 = _errs8 === errors;
                          if (!valid1) {
                            break;
                          }
                        }
                      }
                    } else {
                      validate729.errors = [{ instancePath: instancePath + "/triggers", keyword: "type", params: { type: "array" }, message: "must be array" }];
                      return false;
                    }
                  }
                  var valid0 = _errs6 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.stages !== void 0) {
                    let data5 = data.stages;
                    const _errs9 = errors;
                    if (errors === _errs9) {
                      if (Array.isArray(data5)) {
                        if (data5.length > 30) {
                          validate729.errors = [{ instancePath: instancePath + "/stages", keyword: "maxItems", params: { limit: 30 }, message: "must NOT have more than 30 items" }];
                          return false;
                        } else {
                          var valid2 = true;
                          const len1 = data5.length;
                          for (let i1 = 0; i1 < len1; i1++) {
                            const _errs11 = errors;
                            if (!validate739(data5[i1], { instancePath: instancePath + "/stages/" + i1, parentData: data5, parentDataProperty: i1, rootData })) {
                              vErrors = vErrors === null ? validate739.errors : vErrors.concat(validate739.errors);
                              errors = vErrors.length;
                            }
                            var valid2 = _errs11 === errors;
                            if (!valid2) {
                              break;
                            }
                          }
                        }
                      } else {
                        validate729.errors = [{ instancePath: instancePath + "/stages", keyword: "type", params: { type: "array" }, message: "must be array" }];
                        return false;
                      }
                    }
                    var valid0 = _errs9 === errors;
                  } else {
                    var valid0 = true;
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate729.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate729.errors = vErrors;
  return errors === 0;
}
function validate698(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.targetDecision === void 0 && (missing0 = "targetDecision") || data.environments === void 0 && (missing0 = "environments") || data.services === void 0 && (missing0 = "services") || data.connections === void 0 && (missing0 = "connections") || data.pipeline === void 0 && (missing0 = "pipeline")) {
        validate698.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === "target" || key0 === "targetDecision" || key0 === "environments" || key0 === "services" || key0 === "connections" || key0 === "pipeline")) {
            validate698.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.target !== void 0) {
            let data0 = data.target;
            const _errs2 = errors;
            if (typeof data0 !== "string") {
              validate698.errors = [{ instancePath: instancePath + "/target", keyword: "type", params: { type: "string" }, message: "must be string" }];
              return false;
            }
            if (!(data0 === "azure" || data0 === "aws" || data0 === "gcp")) {
              validate698.errors = [{ instancePath: instancePath + "/target", keyword: "enum", params: { allowedValues: schema175.properties.target.enum }, message: "must be equal to one of the allowed values" }];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.targetDecision !== void 0) {
              const _errs4 = errors;
              if (!validate627(data.targetDecision, { instancePath: instancePath + "/targetDecision", parentData: data, parentDataProperty: "targetDecision", rootData })) {
                vErrors = vErrors === null ? validate627.errors : vErrors.concat(validate627.errors);
                errors = vErrors.length;
              }
              var valid0 = _errs4 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.environments !== void 0) {
                let data2 = data.environments;
                const _errs5 = errors;
                if (errors === _errs5) {
                  if (Array.isArray(data2)) {
                    if (data2.length > 8) {
                      validate698.errors = [{ instancePath: instancePath + "/environments", keyword: "maxItems", params: { limit: 8 }, message: "must NOT have more than 8 items" }];
                      return false;
                    } else {
                      var valid1 = true;
                      const len0 = data2.length;
                      for (let i0 = 0; i0 < len0; i0++) {
                        const _errs7 = errors;
                        if (!validate700(data2[i0], { instancePath: instancePath + "/environments/" + i0, parentData: data2, parentDataProperty: i0, rootData })) {
                          vErrors = vErrors === null ? validate700.errors : vErrors.concat(validate700.errors);
                          errors = vErrors.length;
                        }
                        var valid1 = _errs7 === errors;
                        if (!valid1) {
                          break;
                        }
                      }
                    }
                  } else {
                    validate698.errors = [{ instancePath: instancePath + "/environments", keyword: "type", params: { type: "array" }, message: "must be array" }];
                    return false;
                  }
                }
                var valid0 = _errs5 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.services !== void 0) {
                  let data4 = data.services;
                  const _errs8 = errors;
                  if (errors === _errs8) {
                    if (Array.isArray(data4)) {
                      if (data4.length > 100) {
                        validate698.errors = [{ instancePath: instancePath + "/services", keyword: "maxItems", params: { limit: 100 }, message: "must NOT have more than 100 items" }];
                        return false;
                      } else {
                        var valid2 = true;
                        const len1 = data4.length;
                        for (let i1 = 0; i1 < len1; i1++) {
                          const _errs10 = errors;
                          if (!validate704(data4[i1], { instancePath: instancePath + "/services/" + i1, parentData: data4, parentDataProperty: i1, rootData })) {
                            vErrors = vErrors === null ? validate704.errors : vErrors.concat(validate704.errors);
                            errors = vErrors.length;
                          }
                          var valid2 = _errs10 === errors;
                          if (!valid2) {
                            break;
                          }
                        }
                      }
                    } else {
                      validate698.errors = [{ instancePath: instancePath + "/services", keyword: "type", params: { type: "array" }, message: "must be array" }];
                      return false;
                    }
                  }
                  var valid0 = _errs8 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.connections !== void 0) {
                    let data6 = data.connections;
                    const _errs11 = errors;
                    if (errors === _errs11) {
                      if (Array.isArray(data6)) {
                        if (data6.length > 300) {
                          validate698.errors = [{ instancePath: instancePath + "/connections", keyword: "maxItems", params: { limit: 300 }, message: "must NOT have more than 300 items" }];
                          return false;
                        } else {
                          var valid3 = true;
                          const len2 = data6.length;
                          for (let i2 = 0; i2 < len2; i2++) {
                            const _errs13 = errors;
                            if (!validate723(data6[i2], { instancePath: instancePath + "/connections/" + i2, parentData: data6, parentDataProperty: i2, rootData })) {
                              vErrors = vErrors === null ? validate723.errors : vErrors.concat(validate723.errors);
                              errors = vErrors.length;
                            }
                            var valid3 = _errs13 === errors;
                            if (!valid3) {
                              break;
                            }
                          }
                        }
                      } else {
                        validate698.errors = [{ instancePath: instancePath + "/connections", keyword: "type", params: { type: "array" }, message: "must be array" }];
                        return false;
                      }
                    }
                    var valid0 = _errs11 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.pipeline !== void 0) {
                      const _errs14 = errors;
                      if (!validate729(data.pipeline, { instancePath: instancePath + "/pipeline", parentData: data, parentDataProperty: "pipeline", rootData })) {
                        vErrors = vErrors === null ? validate729.errors : vErrors.concat(validate729.errors);
                        errors = vErrors.length;
                      }
                      var valid0 = _errs14 === errors;
                    } else {
                      var valid0 = true;
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate698.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate698.errors = vErrors;
  return errors === 0;
}
function validate625(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.system === void 0 && (missing0 = "system") || data.components === void 0 && (missing0 = "components") || data.applications === void 0 && (missing0 = "applications") || data.technologies === void 0 && (missing0 = "technologies") || data.patterns === void 0 && (missing0 = "patterns") || data.qualityRequirements === void 0 && (missing0 = "qualityRequirements") || data.decisions === void 0 && (missing0 = "decisions") || data.constraints === void 0 && (missing0 = "constraints") || data.assumptions === void 0 && (missing0 = "assumptions") || data.delivery === void 0 && (missing0 = "delivery")) {
        validate625.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!func1.call(schema157.properties, key0)) {
            validate625.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.system !== void 0) {
            const _errs2 = errors;
            if (!validate626(data.system, { instancePath: instancePath + "/system", parentData: data, parentDataProperty: "system", rootData })) {
              vErrors = vErrors === null ? validate626.errors : vErrors.concat(validate626.errors);
              errors = vErrors.length;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.components !== void 0) {
              let data1 = data.components;
              const _errs3 = errors;
              if (errors === _errs3) {
                if (Array.isArray(data1)) {
                  if (data1.length > 100) {
                    validate625.errors = [{ instancePath: instancePath + "/components", keyword: "maxItems", params: { limit: 100 }, message: "must NOT have more than 100 items" }];
                    return false;
                  } else {
                    var valid1 = true;
                    const len0 = data1.length;
                    for (let i0 = 0; i0 < len0; i0++) {
                      const _errs5 = errors;
                      if (!validate632(data1[i0], { instancePath: instancePath + "/components/" + i0, parentData: data1, parentDataProperty: i0, rootData })) {
                        vErrors = vErrors === null ? validate632.errors : vErrors.concat(validate632.errors);
                        errors = vErrors.length;
                      }
                      var valid1 = _errs5 === errors;
                      if (!valid1) {
                        break;
                      }
                    }
                  }
                } else {
                  validate625.errors = [{ instancePath: instancePath + "/components", keyword: "type", params: { type: "array" }, message: "must be array" }];
                  return false;
                }
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.applications !== void 0) {
                let data3 = data.applications;
                const _errs6 = errors;
                if (errors === _errs6) {
                  if (Array.isArray(data3)) {
                    if (data3.length > 50) {
                      validate625.errors = [{ instancePath: instancePath + "/applications", keyword: "maxItems", params: { limit: 50 }, message: "must NOT have more than 50 items" }];
                      return false;
                    } else {
                      var valid2 = true;
                      const len1 = data3.length;
                      for (let i1 = 0; i1 < len1; i1++) {
                        const _errs8 = errors;
                        if (!validate636(data3[i1], { instancePath: instancePath + "/applications/" + i1, parentData: data3, parentDataProperty: i1, rootData })) {
                          vErrors = vErrors === null ? validate636.errors : vErrors.concat(validate636.errors);
                          errors = vErrors.length;
                        }
                        var valid2 = _errs8 === errors;
                        if (!valid2) {
                          break;
                        }
                      }
                    }
                  } else {
                    validate625.errors = [{ instancePath: instancePath + "/applications", keyword: "type", params: { type: "array" }, message: "must be array" }];
                    return false;
                  }
                }
                var valid0 = _errs6 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.technologies !== void 0) {
                  let data5 = data.technologies;
                  const _errs9 = errors;
                  if (errors === _errs9) {
                    if (Array.isArray(data5)) {
                      if (data5.length > 200) {
                        validate625.errors = [{ instancePath: instancePath + "/technologies", keyword: "maxItems", params: { limit: 200 }, message: "must NOT have more than 200 items" }];
                        return false;
                      } else {
                        var valid3 = true;
                        const len2 = data5.length;
                        for (let i2 = 0; i2 < len2; i2++) {
                          const _errs11 = errors;
                          if (!validate655(data5[i2], { instancePath: instancePath + "/technologies/" + i2, parentData: data5, parentDataProperty: i2, rootData })) {
                            vErrors = vErrors === null ? validate655.errors : vErrors.concat(validate655.errors);
                            errors = vErrors.length;
                          }
                          var valid3 = _errs11 === errors;
                          if (!valid3) {
                            break;
                          }
                        }
                      }
                    } else {
                      validate625.errors = [{ instancePath: instancePath + "/technologies", keyword: "type", params: { type: "array" }, message: "must be array" }];
                      return false;
                    }
                  }
                  var valid0 = _errs9 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.patterns !== void 0) {
                    let data7 = data.patterns;
                    const _errs12 = errors;
                    if (errors === _errs12) {
                      if (Array.isArray(data7)) {
                        if (data7.length > 100) {
                          validate625.errors = [{ instancePath: instancePath + "/patterns", keyword: "maxItems", params: { limit: 100 }, message: "must NOT have more than 100 items" }];
                          return false;
                        } else {
                          var valid4 = true;
                          const len3 = data7.length;
                          for (let i3 = 0; i3 < len3; i3++) {
                            const _errs14 = errors;
                            if (!validate664(data7[i3], { instancePath: instancePath + "/patterns/" + i3, parentData: data7, parentDataProperty: i3, rootData })) {
                              vErrors = vErrors === null ? validate664.errors : vErrors.concat(validate664.errors);
                              errors = vErrors.length;
                            }
                            var valid4 = _errs14 === errors;
                            if (!valid4) {
                              break;
                            }
                          }
                        }
                      } else {
                        validate625.errors = [{ instancePath: instancePath + "/patterns", keyword: "type", params: { type: "array" }, message: "must be array" }];
                        return false;
                      }
                    }
                    var valid0 = _errs12 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.qualityRequirements !== void 0) {
                      let data9 = data.qualityRequirements;
                      const _errs15 = errors;
                      if (errors === _errs15) {
                        if (Array.isArray(data9)) {
                          if (data9.length > 100) {
                            validate625.errors = [{ instancePath: instancePath + "/qualityRequirements", keyword: "maxItems", params: { limit: 100 }, message: "must NOT have more than 100 items" }];
                            return false;
                          } else {
                            var valid5 = true;
                            const len4 = data9.length;
                            for (let i4 = 0; i4 < len4; i4++) {
                              const _errs17 = errors;
                              if (!validate673(data9[i4], { instancePath: instancePath + "/qualityRequirements/" + i4, parentData: data9, parentDataProperty: i4, rootData })) {
                                vErrors = vErrors === null ? validate673.errors : vErrors.concat(validate673.errors);
                                errors = vErrors.length;
                              }
                              var valid5 = _errs17 === errors;
                              if (!valid5) {
                                break;
                              }
                            }
                          }
                        } else {
                          validate625.errors = [{ instancePath: instancePath + "/qualityRequirements", keyword: "type", params: { type: "array" }, message: "must be array" }];
                          return false;
                        }
                      }
                      var valid0 = _errs15 === errors;
                    } else {
                      var valid0 = true;
                    }
                    if (valid0) {
                      if (data.decisions !== void 0) {
                        let data11 = data.decisions;
                        const _errs18 = errors;
                        if (errors === _errs18) {
                          if (Array.isArray(data11)) {
                            if (data11.length > 100) {
                              validate625.errors = [{ instancePath: instancePath + "/decisions", keyword: "maxItems", params: { limit: 100 }, message: "must NOT have more than 100 items" }];
                              return false;
                            } else {
                              var valid6 = true;
                              const len5 = data11.length;
                              for (let i5 = 0; i5 < len5; i5++) {
                                const _errs20 = errors;
                                if (!validate686(data11[i5], { instancePath: instancePath + "/decisions/" + i5, parentData: data11, parentDataProperty: i5, rootData })) {
                                  vErrors = vErrors === null ? validate686.errors : vErrors.concat(validate686.errors);
                                  errors = vErrors.length;
                                }
                                var valid6 = _errs20 === errors;
                                if (!valid6) {
                                  break;
                                }
                              }
                            }
                          } else {
                            validate625.errors = [{ instancePath: instancePath + "/decisions", keyword: "type", params: { type: "array" }, message: "must be array" }];
                            return false;
                          }
                        }
                        var valid0 = _errs18 === errors;
                      } else {
                        var valid0 = true;
                      }
                      if (valid0) {
                        if (data.constraints !== void 0) {
                          let data13 = data.constraints;
                          const _errs21 = errors;
                          if (errors === _errs21) {
                            if (Array.isArray(data13)) {
                              if (data13.length > 50) {
                                validate625.errors = [{ instancePath: instancePath + "/constraints", keyword: "maxItems", params: { limit: 50 }, message: "must NOT have more than 50 items" }];
                                return false;
                              } else {
                                var valid7 = true;
                                const len6 = data13.length;
                                for (let i6 = 0; i6 < len6; i6++) {
                                  const _errs23 = errors;
                                  if (!validate693(data13[i6], { instancePath: instancePath + "/constraints/" + i6, parentData: data13, parentDataProperty: i6, rootData })) {
                                    vErrors = vErrors === null ? validate693.errors : vErrors.concat(validate693.errors);
                                    errors = vErrors.length;
                                  }
                                  var valid7 = _errs23 === errors;
                                  if (!valid7) {
                                    break;
                                  }
                                }
                              }
                            } else {
                              validate625.errors = [{ instancePath: instancePath + "/constraints", keyword: "type", params: { type: "array" }, message: "must be array" }];
                              return false;
                            }
                          }
                          var valid0 = _errs21 === errors;
                        } else {
                          var valid0 = true;
                        }
                        if (valid0) {
                          if (data.assumptions !== void 0) {
                            let data15 = data.assumptions;
                            const _errs24 = errors;
                            if (errors === _errs24) {
                              if (Array.isArray(data15)) {
                                if (data15.length > 50) {
                                  validate625.errors = [{ instancePath: instancePath + "/assumptions", keyword: "maxItems", params: { limit: 50 }, message: "must NOT have more than 50 items" }];
                                  return false;
                                } else {
                                  var valid8 = true;
                                  const len7 = data15.length;
                                  for (let i7 = 0; i7 < len7; i7++) {
                                    const _errs26 = errors;
                                    if (!validate693(data15[i7], { instancePath: instancePath + "/assumptions/" + i7, parentData: data15, parentDataProperty: i7, rootData })) {
                                      vErrors = vErrors === null ? validate693.errors : vErrors.concat(validate693.errors);
                                      errors = vErrors.length;
                                    }
                                    var valid8 = _errs26 === errors;
                                    if (!valid8) {
                                      break;
                                    }
                                  }
                                }
                              } else {
                                validate625.errors = [{ instancePath: instancePath + "/assumptions", keyword: "type", params: { type: "array" }, message: "must be array" }];
                                return false;
                              }
                            }
                            var valid0 = _errs24 === errors;
                          } else {
                            var valid0 = true;
                          }
                          if (valid0) {
                            if (data.delivery !== void 0) {
                              const _errs27 = errors;
                              if (!validate698(data.delivery, { instancePath: instancePath + "/delivery", parentData: data, parentDataProperty: "delivery", rootData })) {
                                vErrors = vErrors === null ? validate698.errors : vErrors.concat(validate698.errors);
                                errors = vErrors.length;
                              }
                              var valid0 = _errs27 === errors;
                            } else {
                              var valid0 = true;
                            }
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate625.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate625.errors = vErrors;
  return errors === 0;
}
function validate52(data, { instancePath = "", parentData, parentDataProperty, rootData = data } = {}) {
  ;
  let vErrors = null;
  let errors = 0;
  if (errors === 0) {
    if (data && typeof data == "object" && !Array.isArray(data)) {
      let missing0;
      if (data.format === void 0 && (missing0 = "format") || data.schemaVersion === void 0 && (missing0 = "schemaVersion") || data.id === void 0 && (missing0 = "id") || data.name === void 0 && (missing0 = "name") || data.description === void 0 && (missing0 = "description") || data.style === void 0 && (missing0 = "style") || data.createdAt === void 0 && (missing0 = "createdAt") || data.updatedAt === void 0 && (missing0 = "updatedAt") || data.createdWith === void 0 && (missing0 = "createdWith") || data.nodes === void 0 && (missing0 = "nodes") || data.edges === void 0 && (missing0 = "edges") || data.groups === void 0 && (missing0 = "groups") || data.contracts === void 0 && (missing0 = "contracts") || data.pages === void 0 && (missing0 = "pages") || data.implementation === void 0 && (missing0 = "implementation") || data.design === void 0 && (missing0 = "design")) {
        validate52.errors = [{ instancePath, keyword: "required", params: { missingProperty: missing0 }, message: "must have required property '" + missing0 + "'" }];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!func1.call(schema19.properties, key0)) {
            validate52.errors = [{ instancePath, keyword: "additionalProperties", params: { additionalProperty: key0 }, message: "must NOT have additional properties" }];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.format !== void 0) {
            const _errs2 = errors;
            if ("cascade.architecture" !== data.format) {
              validate52.errors = [{ instancePath: instancePath + "/format", keyword: "const", params: { allowedValue: "cascade.architecture" }, message: "must be equal to constant" }];
              return false;
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.schemaVersion !== void 0) {
              const _errs3 = errors;
              if (8 !== data.schemaVersion) {
                validate52.errors = [{ instancePath: instancePath + "/schemaVersion", keyword: "const", params: { allowedValue: 8 }, message: "must be equal to constant" }];
                return false;
              }
              var valid0 = _errs3 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.id !== void 0) {
                const _errs4 = errors;
                if (!validate53(data.id, { instancePath: instancePath + "/id", parentData: data, parentDataProperty: "id", rootData })) {
                  vErrors = vErrors === null ? validate53.errors : vErrors.concat(validate53.errors);
                  errors = vErrors.length;
                }
                var valid0 = _errs4 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.name !== void 0) {
                  const _errs5 = errors;
                  if (!validate55(data.name, { instancePath: instancePath + "/name", parentData: data, parentDataProperty: "name", rootData })) {
                    vErrors = vErrors === null ? validate55.errors : vErrors.concat(validate55.errors);
                    errors = vErrors.length;
                  }
                  var valid0 = _errs5 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.description !== void 0) {
                    const _errs6 = errors;
                    if (!validate57(data.description, { instancePath: instancePath + "/description", parentData: data, parentDataProperty: "description", rootData })) {
                      vErrors = vErrors === null ? validate57.errors : vErrors.concat(validate57.errors);
                      errors = vErrors.length;
                    }
                    var valid0 = _errs6 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.style !== void 0) {
                      let data5 = data.style;
                      const _errs7 = errors;
                      const _errs8 = errors;
                      let valid1 = false;
                      let passing0 = null;
                      const _errs9 = errors;
                      if (!validate59(data5, { instancePath: instancePath + "/style", parentData: data, parentDataProperty: "style", rootData })) {
                        vErrors = vErrors === null ? validate59.errors : vErrors.concat(validate59.errors);
                        errors = vErrors.length;
                      }
                      var _valid0 = _errs9 === errors;
                      if (_valid0) {
                        valid1 = true;
                        passing0 = 0;
                      }
                      const _errs10 = errors;
                      if (data5 !== null) {
                        const err0 = { instancePath: instancePath + "/style", keyword: "type", params: { type: "null" }, message: "must be null" };
                        if (vErrors === null) {
                          vErrors = [err0];
                        } else {
                          vErrors.push(err0);
                        }
                        errors++;
                      }
                      var _valid0 = _errs10 === errors;
                      if (_valid0 && valid1) {
                        valid1 = false;
                        passing0 = [passing0, 1];
                      } else {
                        if (_valid0) {
                          valid1 = true;
                          passing0 = 1;
                        }
                      }
                      if (!valid1) {
                        const err1 = { instancePath: instancePath + "/style", keyword: "oneOf", params: { passingSchemas: passing0 }, message: "must match exactly one schema in oneOf" };
                        if (vErrors === null) {
                          vErrors = [err1];
                        } else {
                          vErrors.push(err1);
                        }
                        errors++;
                        validate52.errors = vErrors;
                        return false;
                      } else {
                        errors = _errs8;
                        if (vErrors !== null) {
                          if (_errs8) {
                            vErrors.length = _errs8;
                          } else {
                            vErrors = null;
                          }
                        }
                      }
                      var valid0 = _errs7 === errors;
                    } else {
                      var valid0 = true;
                    }
                    if (valid0) {
                      if (data.createdAt !== void 0) {
                        const _errs12 = errors;
                        if (!validate61(data.createdAt, { instancePath: instancePath + "/createdAt", parentData: data, parentDataProperty: "createdAt", rootData })) {
                          vErrors = vErrors === null ? validate61.errors : vErrors.concat(validate61.errors);
                          errors = vErrors.length;
                        }
                        var valid0 = _errs12 === errors;
                      } else {
                        var valid0 = true;
                      }
                      if (valid0) {
                        if (data.updatedAt !== void 0) {
                          const _errs13 = errors;
                          if (!validate61(data.updatedAt, { instancePath: instancePath + "/updatedAt", parentData: data, parentDataProperty: "updatedAt", rootData })) {
                            vErrors = vErrors === null ? validate61.errors : vErrors.concat(validate61.errors);
                            errors = vErrors.length;
                          }
                          var valid0 = _errs13 === errors;
                        } else {
                          var valid0 = true;
                        }
                        if (valid0) {
                          if (data.createdWith !== void 0) {
                            const _errs14 = errors;
                            if (!validate64(data.createdWith, { instancePath: instancePath + "/createdWith", parentData: data, parentDataProperty: "createdWith", rootData })) {
                              vErrors = vErrors === null ? validate64.errors : vErrors.concat(validate64.errors);
                              errors = vErrors.length;
                            }
                            var valid0 = _errs14 === errors;
                          } else {
                            var valid0 = true;
                          }
                          if (valid0) {
                            if (data.nodes !== void 0) {
                              let data9 = data.nodes;
                              const _errs15 = errors;
                              if (errors === _errs15) {
                                if (Array.isArray(data9)) {
                                  if (data9.length > 100) {
                                    validate52.errors = [{ instancePath: instancePath + "/nodes", keyword: "maxItems", params: { limit: 100 }, message: "must NOT have more than 100 items" }];
                                    return false;
                                  } else {
                                    var valid2 = true;
                                    const len0 = data9.length;
                                    for (let i0 = 0; i0 < len0; i0++) {
                                      const _errs17 = errors;
                                      if (!validate69(data9[i0], { instancePath: instancePath + "/nodes/" + i0, parentData: data9, parentDataProperty: i0, rootData })) {
                                        vErrors = vErrors === null ? validate69.errors : vErrors.concat(validate69.errors);
                                        errors = vErrors.length;
                                      }
                                      var valid2 = _errs17 === errors;
                                      if (!valid2) {
                                        break;
                                      }
                                    }
                                  }
                                } else {
                                  validate52.errors = [{ instancePath: instancePath + "/nodes", keyword: "type", params: { type: "array" }, message: "must be array" }];
                                  return false;
                                }
                              }
                              var valid0 = _errs15 === errors;
                            } else {
                              var valid0 = true;
                            }
                            if (valid0) {
                              if (data.edges !== void 0) {
                                let data11 = data.edges;
                                const _errs18 = errors;
                                if (errors === _errs18) {
                                  if (Array.isArray(data11)) {
                                    if (data11.length > 300) {
                                      validate52.errors = [{ instancePath: instancePath + "/edges", keyword: "maxItems", params: { limit: 300 }, message: "must NOT have more than 300 items" }];
                                      return false;
                                    } else {
                                      var valid3 = true;
                                      const len1 = data11.length;
                                      for (let i1 = 0; i1 < len1; i1++) {
                                        const _errs20 = errors;
                                        if (!validate374(data11[i1], { instancePath: instancePath + "/edges/" + i1, parentData: data11, parentDataProperty: i1, rootData })) {
                                          vErrors = vErrors === null ? validate374.errors : vErrors.concat(validate374.errors);
                                          errors = vErrors.length;
                                        }
                                        var valid3 = _errs20 === errors;
                                        if (!valid3) {
                                          break;
                                        }
                                      }
                                    }
                                  } else {
                                    validate52.errors = [{ instancePath: instancePath + "/edges", keyword: "type", params: { type: "array" }, message: "must be array" }];
                                    return false;
                                  }
                                }
                                var valid0 = _errs18 === errors;
                              } else {
                                var valid0 = true;
                              }
                              if (valid0) {
                                if (data.groups !== void 0) {
                                  let data13 = data.groups;
                                  const _errs21 = errors;
                                  if (errors === _errs21) {
                                    if (Array.isArray(data13)) {
                                      if (data13.length > 50) {
                                        validate52.errors = [{ instancePath: instancePath + "/groups", keyword: "maxItems", params: { limit: 50 }, message: "must NOT have more than 50 items" }];
                                        return false;
                                      } else {
                                        var valid4 = true;
                                        const len2 = data13.length;
                                        for (let i2 = 0; i2 < len2; i2++) {
                                          const _errs23 = errors;
                                          if (!validate438(data13[i2], { instancePath: instancePath + "/groups/" + i2, parentData: data13, parentDataProperty: i2, rootData })) {
                                            vErrors = vErrors === null ? validate438.errors : vErrors.concat(validate438.errors);
                                            errors = vErrors.length;
                                          }
                                          var valid4 = _errs23 === errors;
                                          if (!valid4) {
                                            break;
                                          }
                                        }
                                      }
                                    } else {
                                      validate52.errors = [{ instancePath: instancePath + "/groups", keyword: "type", params: { type: "array" }, message: "must be array" }];
                                      return false;
                                    }
                                  }
                                  var valid0 = _errs21 === errors;
                                } else {
                                  var valid0 = true;
                                }
                                if (valid0) {
                                  if (data.contracts !== void 0) {
                                    let data15 = data.contracts;
                                    const _errs24 = errors;
                                    if (errors === _errs24) {
                                      if (Array.isArray(data15)) {
                                        if (data15.length > 200) {
                                          validate52.errors = [{ instancePath: instancePath + "/contracts", keyword: "maxItems", params: { limit: 200 }, message: "must NOT have more than 200 items" }];
                                          return false;
                                        } else {
                                          var valid5 = true;
                                          const len3 = data15.length;
                                          for (let i3 = 0; i3 < len3; i3++) {
                                            const _errs26 = errors;
                                            if (!validate448(data15[i3], { instancePath: instancePath + "/contracts/" + i3, parentData: data15, parentDataProperty: i3, rootData })) {
                                              vErrors = vErrors === null ? validate448.errors : vErrors.concat(validate448.errors);
                                              errors = vErrors.length;
                                            }
                                            var valid5 = _errs26 === errors;
                                            if (!valid5) {
                                              break;
                                            }
                                          }
                                        }
                                      } else {
                                        validate52.errors = [{ instancePath: instancePath + "/contracts", keyword: "type", params: { type: "array" }, message: "must be array" }];
                                        return false;
                                      }
                                    }
                                    var valid0 = _errs24 === errors;
                                  } else {
                                    var valid0 = true;
                                  }
                                  if (valid0) {
                                    if (data.pages !== void 0) {
                                      let data17 = data.pages;
                                      const _errs27 = errors;
                                      if (errors === _errs27) {
                                        if (Array.isArray(data17)) {
                                          if (data17.length > 20) {
                                            validate52.errors = [{ instancePath: instancePath + "/pages", keyword: "maxItems", params: { limit: 20 }, message: "must NOT have more than 20 items" }];
                                            return false;
                                          } else {
                                            var valid6 = true;
                                            const len4 = data17.length;
                                            for (let i4 = 0; i4 < len4; i4++) {
                                              const _errs29 = errors;
                                              if (!validate456(data17[i4], { instancePath: instancePath + "/pages/" + i4, parentData: data17, parentDataProperty: i4, rootData })) {
                                                vErrors = vErrors === null ? validate456.errors : vErrors.concat(validate456.errors);
                                                errors = vErrors.length;
                                              }
                                              var valid6 = _errs29 === errors;
                                              if (!valid6) {
                                                break;
                                              }
                                            }
                                          }
                                        } else {
                                          validate52.errors = [{ instancePath: instancePath + "/pages", keyword: "type", params: { type: "array" }, message: "must be array" }];
                                          return false;
                                        }
                                      }
                                      var valid0 = _errs27 === errors;
                                    } else {
                                      var valid0 = true;
                                    }
                                    if (valid0) {
                                      if (data.simulation !== void 0) {
                                        const _errs30 = errors;
                                        if (!validate521(data.simulation, { instancePath: instancePath + "/simulation", parentData: data, parentDataProperty: "simulation", rootData })) {
                                          vErrors = vErrors === null ? validate521.errors : vErrors.concat(validate521.errors);
                                          errors = vErrors.length;
                                        }
                                        var valid0 = _errs30 === errors;
                                      } else {
                                        var valid0 = true;
                                      }
                                      if (valid0) {
                                        if (data.implementation !== void 0) {
                                          const _errs31 = errors;
                                          if (!validate599(data.implementation, { instancePath: instancePath + "/implementation", parentData: data, parentDataProperty: "implementation", rootData })) {
                                            vErrors = vErrors === null ? validate599.errors : vErrors.concat(validate599.errors);
                                            errors = vErrors.length;
                                          }
                                          var valid0 = _errs31 === errors;
                                        } else {
                                          var valid0 = true;
                                        }
                                        if (valid0) {
                                          if (data.design !== void 0) {
                                            const _errs32 = errors;
                                            if (!validate625(data.design, { instancePath: instancePath + "/design", parentData: data, parentDataProperty: "design", rootData })) {
                                              vErrors = vErrors === null ? validate625.errors : vErrors.concat(validate625.errors);
                                              errors = vErrors.length;
                                            }
                                            var valid0 = _errs32 === errors;
                                          } else {
                                            var valid0 = true;
                                          }
                                        }
                                      }
                                    }
                                  }
                                }
                              }
                            }
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate52.errors = [{ instancePath, keyword: "type", params: { type: "object" }, message: "must be object" }];
      return false;
    }
  }
  validate52.errors = vErrors;
  return errors === 0;
}
export {
  validateDocument_standalone_default as default,
  validate
};
