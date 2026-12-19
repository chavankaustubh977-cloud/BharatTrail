// node_modules/hono/dist/http-exception.js
/**
* `HTTPException` must be used when a fatal error such as authentication failure occurs.
*
* @see {@link https://hono.dev/docs/api/exception}
*
* @param {StatusCode} status - status code of HTTPException
* @param {HTTPExceptionOptions} options - options of HTTPException
* @param {HTTPExceptionOptions["res"]} options.res - response of options of HTTPException
* @param {HTTPExceptionOptions["message"]} options.message - message of options of HTTPException
* @param {HTTPExceptionOptions["cause"]} options.cause - cause of options of HTTPException
*
* @example
* ```ts
* import { HTTPException } from 'hono/http-exception'
*
* // ...
*
* app.post('/auth', async (c, next) => {
*   // authentication
*   if (authorized === false) {
*     throw new HTTPException(401, { message: 'Custom error message' })
*   }
*   await next()
* })
* ```
*/
var HTTPException = class extends Error {
	res;
	status;
	/**
	* Creates an instance of `HTTPException`.
	* @param status - HTTP status code for the exception. Defaults to 500.
	* @param options - Additional options for the exception.
	*/
	constructor(status = 500, options) {
		super(options?.message, { cause: options?.cause });
		this.res = options?.res;
		this.status = status;
	}
	/**
	* Returns the response object associated with the exception.
	* If a response object is not provided, a new response is created with the error message and status code.
	* @returns The response object.
	*/
	getResponse() {
		if (this.res) return new Response(this.res.body, {
			status: this.status,
			headers: this.res.headers
		});
		return new Response(this.message, { status: this.status });
	}
};
// node_modules/hono/dist/request/constants.js
var GET_MATCH_RESULT = Symbol();
// node_modules/hono/dist/utils/buffer.js
var bufferToFormData = (arrayBuffer, contentType) => {
	return new Response(arrayBuffer, { headers: { "Content-Type": contentType.replace(/^[^;]+/, (mediaType) => mediaType.toLowerCase()) } }).formData();
};
// node_modules/hono/dist/utils/body.js
var MAX_NESTED_OBJECTS = 1e4;
var isRawRequest = (request) => "headers" in request;
var parseBody = async (request, options = Object.create(null)) => {
	const { all = false, dot = false } = options;
	const mediaType = (isRawRequest(request) ? request.headers : request.raw.headers).get("Content-Type")?.split(";")[0].trim().toLowerCase();
	if (mediaType === "multipart/form-data" || mediaType === "application/x-www-form-urlencoded") return parseFormData(request, {
		all,
		dot
	});
	return {};
};
/**
* Parses form data from a request.
*
* @template T - The type of the parsed body data.
* @param {HonoRequest | Request} request - The request object containing form data.
* @param {ParseBodyOptions} options - Options for parsing the form data.
* @returns {Promise<T>} The parsed body data.
*/
async function parseFormData(request, options) {
	if (!isRawRequest(request) && request.bodyCache.formData) return convertFormDataToBodyData(await request.bodyCache.formData, options);
	const headers = isRawRequest(request) ? request.headers : request.raw.headers;
	const formDataPromise = bufferToFormData(await request.arrayBuffer(), headers.get("Content-Type") || "");
	if (!isRawRequest(request)) request.bodyCache.formData = formDataPromise;
	const formData = await formDataPromise;
	if (formData) return convertFormDataToBodyData(formData, options);
	return {};
}
/**
* Converts form data to body data based on the provided options.
*
* @template T - The type of the parsed body data.
* @param {FormData} formData - The form data to convert.
* @param {ParseBodyOptions} options - Options for parsing the form data.
* @returns {T} The converted body data.
*/
function convertFormDataToBodyData(formData, options) {
	const form = Object.create(null);
	const nestingState = { count: 0 };
	formData.forEach((value, key) => {
		if (!(options.all || key.endsWith("[]"))) form[key] = value;
		else handleParsingAllValues(form, key, value);
	});
	if (options.dot) Object.entries(form).forEach(([key, value]) => {
		if (key.includes(".")) {
			handleParsingNestedValues(form, key, value, nestingState);
			delete form[key];
		}
	});
	return form;
}
/**
* Handles parsing all values for a given key, supporting multiple values as arrays.
*
* @param {BodyData} form - The form data object.
* @param {string} key - The key to parse.
* @param {FormDataEntryValue} value - The value to assign.
*/
var handleParsingAllValues = (form, key, value) => {
	if (form[key] !== void 0) {
		if (Array.isArray(form[key])) form[key].push(value);
		else form[key] = [form[key], value];
	} else if (!key.endsWith("[]")) form[key] = value;
	else form[key] = [value];
};
/**
* Handles parsing nested values using dot notation keys.
*
* @param {BodyData} form - The form data object.
* @param {string} key - The dot notation key.
* @param {BodyDataValue} value - The value to assign.
*/
var handleParsingNestedValues = (form, key, value, state) => {
	if (/(?:^|\.)__proto__\./.test(key)) return;
	let nestedForm = form;
	const keys = key.split(".", 34);
	if (keys.length > 33) throwNestingLimitExceeded();
	keys.forEach((key, index) => {
		if (index === keys.length - 1) nestedForm[key] = value;
		else {
			if (!nestedForm[key] || typeof nestedForm[key] !== "object" || Array.isArray(nestedForm[key]) || nestedForm[key] instanceof File) {
				if (state.count++ >= MAX_NESTED_OBJECTS) throwNestingLimitExceeded();
				nestedForm[key] = Object.create(null);
			}
			nestedForm = nestedForm[key];
		}
	});
};
var throwNestingLimitExceeded = () => {
	throw new Error("Nesting limit exceeded");
};
// node_modules/hono/dist/utils/url.js
var splitPath = (path) => {
	const paths = path.split("/");
	if (paths[0] === "") paths.shift();
	return paths;
};
var splitRoutingPath = (routePath) => {
	const { groups, path } = extractGroupsFromPath(routePath);
	return replaceGroupMarks(splitPath(path), groups);
};
var extractGroupsFromPath = (path) => {
	const groups = [];
	path = path.replace(/\{[^}]+\}/g, (match, index) => {
		const mark = `@${index}`;
		groups.push([mark, match]);
		return mark;
	});
	return {
		groups,
		path
	};
};
var replaceGroupMarks = (paths, groups) => {
	for (let i = groups.length - 1; i >= 0; i--) {
		const [mark] = groups[i];
		for (let j = paths.length - 1; j >= 0; j--) if (paths[j].includes(mark)) {
			paths[j] = paths[j].replace(mark, groups[i][1]);
			break;
		}
	}
	return paths;
};
var patternCache = {};
var getPattern = (label, next) => {
	if (label === "*") return "*";
	const match = label.match(/^\:([^\{\}]+)(?:\{(.+)\})?$/);
	if (match) {
		const cacheKey = `${label}#${next}`;
		if (!patternCache[cacheKey]) {
			if (match[2]) patternCache[cacheKey] = next && next[0] !== ":" && next[0] !== "*" ? [
				cacheKey,
				match[1],
				new RegExp(`^${match[2]}(?=/${next})`)
			] : [
				label,
				match[1],
				new RegExp(`^${match[2]}$`)
			];
			else patternCache[cacheKey] = [
				label,
				match[1],
				true
			];
		}
		return patternCache[cacheKey];
	}
	return null;
};
var tryDecode = (str, decoder) => {
	try {
		return decoder(str);
	} catch {
		return str.replace(/(?:%[0-9A-Fa-f]{2})+/g, (match) => {
			try {
				return decoder(match);
			} catch {
				return match;
			}
		});
	}
};
var decodeURIWithPreservedPercent = (value) => decodeURI(value.includes("%25") ? value.replace(/%25/g, "%2525") : value);
var getPath = (request) => {
	const url = request.url;
	const start = url.indexOf("/", url.indexOf(":") + 4);
	let i = start;
	for (; i < url.length; i++) {
		const charCode = url.charCodeAt(i);
		if (charCode === 37) {
			const queryIndex = url.indexOf("?", i);
			const hashIndex = url.indexOf("#", i);
			const end = queryIndex === -1 ? hashIndex === -1 ? void 0 : hashIndex : hashIndex === -1 ? queryIndex : Math.min(queryIndex, hashIndex);
			const path = url.slice(start, end);
			const decoded = tryDecode(path, decodeURIWithPreservedPercent);
			if (/%(?![0-9A-Fa-f]{2})/.test(path)) {
				const rewritten = new URL("http://localhost");
				rewritten.pathname = decoded.replace(/[\\\t\n\r]/g, encodeURIComponent);
				if (tryDecode(rewritten.pathname, decodeURIWithPreservedPercent) !== decoded) return tryDecode(path.replace(/%(?![0-9A-Fa-f]{2})/g, "%25"), decodeURIWithPreservedPercent);
			}
			return decoded;
		} else if (charCode === 63 || charCode === 35) break;
	}
	return url.slice(start, i);
};
var getPathNoStrict = (request) => {
	const result = getPath(request);
	return result.length > 1 && result.at(-1) === "/" ? result.slice(0, -1) : result;
};
/**
* Merge paths.
* @param {string[]} ...paths - The paths to merge.
* @returns {string} The merged path.
* @example
* mergePath('/api', '/users') // '/api/users'
* mergePath('/api/', '/users') // '/api/users'
* mergePath('/api', '/') // '/api'
* mergePath('/api/', '/') // '/api/'
*/
var mergePath = (base, sub, ...rest) => {
	if (rest.length) sub = mergePath(sub, ...rest);
	return `${base?.[0] === "/" ? "" : "/"}${base}${sub === "/" ? "" : `${base?.at(-1) === "/" ? "" : "/"}${sub?.[0] === "/" ? sub.slice(1) : sub}`}`;
};
var checkOptionalParameter = (path) => {
	if (path.charCodeAt(path.length - 1) !== 63 || !path.includes(":")) return null;
	const segments = path.split("/");
	const results = [];
	let basePath = "";
	segments.forEach((segment) => {
		if (segment !== "" && !/\:/.test(segment)) basePath += "/" + segment;
		else if (/\:/.test(segment)) {
			if (segment.charCodeAt(segment.length - 1) === 63) {
				if (results.length === 0 && basePath === "") results.push("/");
				else results.push(basePath);
				const optionalSegment = segment.slice(0, -1);
				basePath += "/" + optionalSegment;
				results.push(basePath);
			} else basePath += "/" + segment;
		}
	});
	return results.filter((v, i, a) => a.indexOf(v) === i);
};
var tryDecodeURIComponent = (str) => str.indexOf("%") !== -1 ? tryDecode(str, decodeURIComponent_) : str;
var _decodeURI = (value) => {
	if (value.indexOf("+") !== -1) value = value.replace(/\+/g, " ");
	return tryDecodeURIComponent(value);
};
var _getQueryParam = (url, key, multiple) => {
	const hashIndex = url.indexOf("#", 8);
	if (hashIndex !== -1) url = url.slice(0, hashIndex);
	let encoded;
	if (!multiple && key && !/[%+&=]/.test(key)) {
		const queryIndex = url.indexOf("?", 8);
		let keyIndex = queryIndex;
		if (keyIndex === -1) return;
		if (!url.startsWith(key, keyIndex + 1)) keyIndex = url.indexOf(`&${key}`, keyIndex + 1);
		while (keyIndex !== -1) {
			const trailingKeyCode = url.charCodeAt(keyIndex + key.length + 1);
			if (trailingKeyCode === 61 || trailingKeyCode === 38 || isNaN(trailingKeyCode)) {
				if (keyIndex > queryIndex && /(?:^|&)[^=&]*[%+]/.test(url.slice(queryIndex + 1, keyIndex))) break;
				if (trailingKeyCode === 61) {
					const valueIndex = keyIndex + key.length + 2;
					const endIndex = url.indexOf("&", valueIndex);
					return _decodeURI(url.slice(valueIndex, endIndex === -1 ? void 0 : endIndex));
				}
				return "";
			}
			keyIndex = url.indexOf(`&${key}`, keyIndex + 1);
		}
		encoded = /[%+]/.test(url);
		if (!encoded) return;
	}
	const results = Object.create(null);
	encoded ??= /[%+]/.test(url);
	let keyIndex = url.indexOf("?", 8);
	while (keyIndex !== -1) {
		const nextKeyIndex = url.indexOf("&", keyIndex + 1);
		let valueIndex = url.indexOf("=", keyIndex);
		if (valueIndex > nextKeyIndex && nextKeyIndex !== -1) valueIndex = -1;
		let name = url.slice(keyIndex + 1, valueIndex === -1 ? nextKeyIndex === -1 ? void 0 : nextKeyIndex : valueIndex);
		if (encoded) name = _decodeURI(name);
		keyIndex = nextKeyIndex;
		if (name === "") continue;
		let value;
		if (valueIndex === -1) value = "";
		else {
			value = url.slice(valueIndex + 1, nextKeyIndex === -1 ? void 0 : nextKeyIndex);
			if (encoded) value = _decodeURI(value);
		}
		if (multiple) {
			if (!(results[name] && Array.isArray(results[name]))) results[name] = [];
			results[name].push(value);
		} else results[name] ??= value;
	}
	return key ? results[key] : results;
};
var getQueryParam = _getQueryParam;
var getQueryParams = (url, key) => {
	return _getQueryParam(url, key, true);
};
var decodeURIComponent_ = decodeURIComponent;
// node_modules/hono/dist/request.js
var HonoRequest = class {
	/**
	* `.raw` can get the raw Request object.
	*
	* @see {@link https://hono.dev/docs/api/request#raw}
	*
	* @example
	* ```ts
	* // For Cloudflare Workers
	* app.post('/', async (c) => {
	*   const metadata = c.req.raw.cf?.hostMetadata?
	*   ...
	* })
	* ```
	*/
	raw;
	#validatedData;
	#matchResult;
	routeIndex = 0;
	/**
	* `.path` can get the pathname of the request.
	*
	* @see {@link https://hono.dev/docs/api/request#path}
	*
	* @example
	* ```ts
	* app.get('/about/me', (c) => {
	*   const pathname = c.req.path // `/about/me`
	* })
	* ```
	*/
	path;
	bodyCache = {};
	constructor(request, path = "/", matchResult = [[]]) {
		this.raw = request;
		this.path = path;
		this.#matchResult = matchResult;
	}
	param(key) {
		return key ? this.#getDecodedParam(key) : this.#getAllDecodedParams();
	}
	#getDecodedParam(key) {
		const paramKey = this.#matchResult[0][this.routeIndex]?.[1][key];
		const param = this.#getParamValue(paramKey);
		return param && tryDecodeURIComponent(param);
	}
	#getAllDecodedParams() {
		const decoded = {};
		const keys = Object.keys(this.#matchResult[0][this.routeIndex]?.[1] ?? {});
		for (const key of keys) {
			const value = this.#getParamValue(this.#matchResult[0][this.routeIndex][1][key]);
			if (value !== void 0) decoded[key] = tryDecodeURIComponent(value);
		}
		return decoded;
	}
	#getParamValue(paramKey) {
		return this.#matchResult[1] ? this.#matchResult[1][paramKey] : paramKey;
	}
	query(key) {
		return getQueryParam(this.url, key);
	}
	queries(key) {
		return getQueryParams(this.url, key);
	}
	header(name) {
		if (name) return this.raw.headers.get(name) ?? void 0;
		const headerData = Object.create(null);
		this.raw.headers.forEach((value, key) => {
			headerData[key] = value;
		});
		return headerData;
	}
	async parseBody(options) {
		return parseBody(this, options);
	}
	#cachedBody = (key) => {
		const { bodyCache, raw } = this;
		const cachedBody = bodyCache[key];
		if (cachedBody) return cachedBody;
		for (const anyCachedKey in bodyCache) return bodyCache[anyCachedKey].then((body) => {
			if (anyCachedKey === "json") body = JSON.stringify(body);
			const contentType = anyCachedKey === "formData" ? void 0 : raw.headers.get("content-type");
			return new Response(body, { headers: contentType ? { "Content-Type": contentType } : void 0 })[key]();
		});
		return bodyCache[key] = raw[key]();
	};
	/**
	* `.json()` can parse Request body of type `application/json`
	*
	* @see {@link https://hono.dev/docs/api/request#json}
	*
	* @example
	* ```ts
	* app.post('/entry', async (c) => {
	*   const body = await c.req.json()
	* })
	* ```
	*/
	json() {
		return this.#cachedBody("text").then((text) => JSON.parse(text));
	}
	/**
	* `.text()` can parse Request body of type `text/plain`
	*
	* @see {@link https://hono.dev/docs/api/request#text}
	*
	* @example
	* ```ts
	* app.post('/entry', async (c) => {
	*   const body = await c.req.text()
	* })
	* ```
	*/
	text() {
		return this.#cachedBody("text");
	}
	/**
	* `.arrayBuffer()` parse Request body as an `ArrayBuffer`
	*
	* @see {@link https://hono.dev/docs/api/request#arraybuffer}
	*
	* @example
	* ```ts
	* app.post('/entry', async (c) => {
	*   const body = await c.req.arrayBuffer()
	* })
	* ```
	*/
	arrayBuffer() {
		return this.#cachedBody("arrayBuffer");
	}
	/**
	* `.bytes()` parses the request body as a `Uint8Array`.
	*
	* @see {@link https://hono.dev/docs/api/request#bytes}
	*
	* @example
	* ```ts
	* app.post('/entry', async (c) => {
	*   const body = await c.req.bytes()
	* })
	* ```
	*/
	bytes() {
		return this.#cachedBody("arrayBuffer").then((buffer) => new Uint8Array(buffer));
	}
	/**
	* Parses the request body as a `Blob`.
	* @example
	* ```ts
	* app.post('/entry', async (c) => {
	*   const body = await c.req.blob();
	* });
	* ```
	* @see https://hono.dev/docs/api/request#blob
	*/
	blob() {
		return this.#cachedBody("blob");
	}
	/**
	* Parses the request body as `FormData`.
	* @example
	* ```ts
	* app.post('/entry', async (c) => {
	*   const body = await c.req.formData();
	* });
	* ```
	* @see https://hono.dev/docs/api/request#formdata
	*/
	formData() {
		return this.#cachedBody("formData");
	}
	/**
	* Adds validated data to the request.
	*
	* @param target - The target of the validation.
	* @param data - The validated data to add.
	*/
	addValidatedData(target, data) {
		(this.#validatedData ??= {})[target] = data;
	}
	valid(target) {
		return this.#validatedData?.[target];
	}
	/**
	* `.url` can get the request url strings.
	*
	* @see {@link https://hono.dev/docs/api/request#url}
	*
	* @example
	* ```ts
	* app.get('/about/me', (c) => {
	*   const url = c.req.url // `http://localhost:8787/about/me`
	*   ...
	* })
	* ```
	*/
	get url() {
		return this.raw.url;
	}
	/**
	* `.method` can get the method name of the request.
	*
	* @see {@link https://hono.dev/docs/api/request#method}
	*
	* @example
	* ```ts
	* app.get('/about/me', (c) => {
	*   const method = c.req.method // `GET`
	* })
	* ```
	*/
	get method() {
		return this.raw.method;
	}
	get [GET_MATCH_RESULT]() {
		return this.#matchResult;
	}
	/**
	* `.matchedRoutes` can return a matched route in the handler
	*
	* @deprecated
	*
	* Use matchedRoutes helper defined in "hono/route" instead.
	*
	* @see {@link https://hono.dev/docs/api/request#matchedroutes}
	*
	* @example
	* ```ts
	* app.use('*', async function logger(c, next) {
	*   await next()
	*   c.req.matchedRoutes.forEach(({ handler, method, path }, i) => {
	*     const name = handler.name || (handler.length < 2 ? '[handler]' : '[middleware]')
	*     console.log(
	*       method,
	*       ' ',
	*       path,
	*       ' '.repeat(Math.max(10 - path.length, 0)),
	*       name,
	*       i === c.req.routeIndex ? '<- respond from here' : ''
	*     )
	*   })
	* })
	* ```
	*/
	get matchedRoutes() {
		return this.#matchResult[0].map(([[, route]]) => route);
	}
	/**
	* `.routePath` can retrieve the path registered within the handler
	*
	* @deprecated
	*
	* Use routePath helper defined in "hono/route" instead.
	*
	* @see {@link https://hono.dev/docs/api/request#routepath}
	*
	* @example
	* ```ts
	* app.get('/posts/:id', (c) => {
	*   return c.json({ path: c.req.routePath })
	* })
	* ```
	*/
	get routePath() {
		return this.#matchResult[0].map(([[, route]]) => route)[this.routeIndex].path;
	}
};
// node_modules/hono/dist/utils/html.js
/**
* @module
* HTML utility.
*/
var HtmlEscapedCallbackPhase = {
	Stringify: 1,
	BeforeStream: 2,
	Stream: 3
};
var raw = (value, callbacks) => {
	const escapedString = new String(value);
	escapedString.isEscaped = true;
	escapedString.callbacks = callbacks;
	return escapedString;
};
var resolveCallback = async (str, phase, preserveCallbacks, context, buffer) => {
	if (typeof str === "object" && !(str instanceof String)) {
		if (!(str instanceof Promise)) str = str.toString();
		if (str instanceof Promise) str = await str;
	}
	const callbacks = str.callbacks;
	if (!callbacks?.length) return Promise.resolve(str);
	if (buffer) buffer[0] += str;
	else buffer = [str];
	const resStr = Promise.all(callbacks.map((c) => c({
		phase,
		buffer,
		context
	}))).then((res) => Promise.all(res.filter(Boolean).map((str) => resolveCallback(str, phase, false, context, buffer))).then(() => buffer[0]));
	if (preserveCallbacks) return raw(await resStr, callbacks);
	else return resStr;
};
// node_modules/hono/dist/context.js
var TEXT_PLAIN = "text/plain; charset=UTF-8";
var setDefaultContentType = (contentType, headers) => {
	return {
		"Content-Type": contentType,
		...headers
	};
};
var createResponseInstance = (body, init) => new Response(body, init);
var Context = class {
	#rawRequest;
	#req;
	/**
	* `.env` can get bindings (environment variables, secrets, KV namespaces, D1 database, R2 bucket etc.) in Cloudflare Workers.
	*
	* @see {@link https://hono.dev/docs/api/context#env}
	*
	* @example
	* ```ts
	* // Environment object for Cloudflare Workers
	* app.get('*', async c => {
	*   const counter = c.env.COUNTER
	* })
	* ```
	*/
	env = {};
	#var;
	finalized = false;
	/**
	* `.error` can get the error object from the middleware if the Handler throws an error.
	*
	* @see {@link https://hono.dev/docs/api/context#error}
	*
	* @example
	* ```ts
	* app.use('*', async (c, next) => {
	*   await next()
	*   if (c.error) {
	*     // do something...
	*   }
	* })
	* ```
	*/
	error;
	#status;
	#executionCtx;
	#res;
	#layout;
	#renderer;
	#notFoundHandler;
	#preparedHeaders;
	#matchResult;
	#path;
	/**
	* Creates an instance of the Context class.
	*
	* @param req - The Request object.
	* @param options - Optional configuration options for the context.
	*/
	constructor(req, options) {
		this.#rawRequest = req;
		if (options) {
			this.#executionCtx = options.executionCtx;
			this.env = options.env;
			this.#notFoundHandler = options.notFoundHandler;
			this.#path = options.path;
			this.#matchResult = options.matchResult;
		}
	}
	/**
	* `.req` is the instance of {@link HonoRequest}.
	*/
	get req() {
		this.#req ??= new HonoRequest(this.#rawRequest, this.#path, this.#matchResult);
		return this.#req;
	}
	/**
	* @see {@link https://hono.dev/docs/api/context#event}
	* The FetchEvent associated with the current request.
	*
	* @throws Will throw an error if the context does not have a FetchEvent.
	*/
	get event() {
		if (this.#executionCtx && "respondWith" in this.#executionCtx) return this.#executionCtx;
		else throw Error("This context has no FetchEvent");
	}
	/**
	* @see {@link https://hono.dev/docs/api/context#executionctx}
	* The ExecutionContext associated with the current request.
	*
	* @throws Will throw an error if the context does not have an ExecutionContext.
	*/
	get executionCtx() {
		if (this.#executionCtx) return this.#executionCtx;
		else throw Error("This context has no ExecutionContext");
	}
	/**
	* @see {@link https://hono.dev/docs/api/context#res}
	* The Response object for the current request.
	*/
	get res() {
		return this.#res ||= createResponseInstance(null, { headers: this.#preparedHeaders ??= new Headers() });
	}
	/**
	* Sets the Response object for the current request.
	*
	* @param _res - The Response object to set.
	*/
	set res(_res) {
		if (this.#res && _res) {
			_res = createResponseInstance(_res.body, _res);
			for (const [k, v] of this.#res.headers.entries()) {
				if (k === "content-type") continue;
				if (k === "set-cookie") {
					const cookies = this.#res.headers.getSetCookie();
					_res.headers.delete("set-cookie");
					for (const cookie of cookies) _res.headers.append("set-cookie", cookie);
				} else _res.headers.set(k, v);
			}
		}
		this.#res = _res;
		this.finalized = true;
	}
	/**
	* `.render()` can create a response within a layout.
	*
	* @see {@link https://hono.dev/docs/api/context#render-setrenderer}
	*
	* @example
	* ```ts
	* app.get('/', (c) => {
	*   return c.render('Hello!')
	* })
	* ```
	*/
	render = (...args) => {
		this.#renderer ??= (content) => this.html(content);
		return this.#renderer(...args);
	};
	/**
	* Sets the layout for the response.
	*
	* @param layout - The layout to set.
	* @returns The layout function.
	*/
	setLayout = (layout) => this.#layout = layout;
	/**
	* Gets the current layout for the response.
	*
	* @returns The current layout function.
	*/
	getLayout = () => this.#layout;
	/**
	* `.setRenderer()` can set the layout in the custom middleware.
	*
	* @see {@link https://hono.dev/docs/api/context#render-setrenderer}
	*
	* @example
	* ```tsx
	* app.use('*', async (c, next) => {
	*   c.setRenderer((content) => {
	*     return c.html(
	*       <html>
	*         <body>
	*           <p>{content}</p>
	*         </body>
	*       </html>
	*     )
	*   })
	*   await next()
	* })
	* ```
	*/
	setRenderer = (renderer) => {
		this.#renderer = renderer;
	};
	/**
	* `.header()` can set headers.
	*
	* @see {@link https://hono.dev/docs/api/context#header}
	*
	* @example
	* ```ts
	* app.get('/welcome', (c) => {
	*   // Set headers
	*   c.header('X-Message', 'Hello!')
	*   c.header('Content-Type', 'text/plain')
	*
	*   // Append multiple headers using the append option (e.g. Vary)
	*   c.header('Vary', 'Accept-Encoding', { append: true })
	*   c.header('Vary', 'User-Agent', { append: true })
	*
	*   return c.body('Thank you for coming')
	* })
	* ```
	*/
	header = (name, value, options) => {
		if (this.finalized && !this.#res.bodyUsed) this.#res = createResponseInstance(this.#res.body, this.#res);
		const headers = this.#res ? this.#res.headers : this.#preparedHeaders ??= new Headers();
		if (value === void 0) headers.delete(name);
		else if (options?.append) headers.append(name, value);
		else headers.set(name, value);
	};
	status = (status) => {
		this.#status = status;
	};
	/**
	* `.set()` can set the value specified by the key.
	*
	* @see {@link https://hono.dev/docs/api/context#set-get}
	*
	* @example
	* ```ts
	* app.use('*', async (c, next) => {
	*   c.set('message', 'Hono is hot!!')
	*   await next()
	* })
	* ```
	*/
	set = (key, value) => {
		this.#var ??= /* @__PURE__ */ new Map();
		this.#var.set(key, value);
	};
	/**
	* `.get()` can use the value specified by the key.
	*
	* @see {@link https://hono.dev/docs/api/context#set-get}
	*
	* @example
	* ```ts
	* app.get('/', (c) => {
	*   const message = c.get('message')
	*   return c.text(`The message is "${message}"`)
	* })
	* ```
	*/
	get = (key) => {
		return this.#var ? this.#var.get(key) : void 0;
	};
	/**
	* `.var` can access the value of a variable.
	*
	* @see {@link https://hono.dev/docs/api/context#var}
	*
	* @example
	* ```ts
	* const result = c.var.client.oneMethod()
	* ```
	*/
	get var() {
		if (!this.#var) return {};
		return Object.fromEntries(this.#var);
	}
	#newResponse(data, arg, headers) {
		let responseHeaders = this.#res ? new Headers(this.#res.headers) : this.#preparedHeaders;
		if (typeof arg === "object" && arg.headers) {
			responseHeaders ??= new Headers();
			for (const [key, value] of new Headers(arg.headers)) if (key === "set-cookie") responseHeaders.append(key, value);
			else responseHeaders.set(key, value);
		}
		if (headers) {
			if (!responseHeaders) {
				let count = 0;
				for (const k in headers) if (++count > 1 || typeof headers[k] !== "string") {
					responseHeaders = new Headers();
					break;
				}
			}
			if (responseHeaders) for (const k in headers) {
				const v = headers[k];
				if (typeof v === "string") responseHeaders.set(k, v);
				else {
					responseHeaders.delete(k);
					for (const v2 of v) responseHeaders.append(k, v2);
				}
			}
		}
		return createResponseInstance(data, {
			status: typeof arg === "number" ? arg : arg?.status ?? this.#status,
			headers: responseHeaders ?? headers
		});
	}
	newResponse = (...args) => this.#newResponse(...args);
	/**
	* `.body()` can return the HTTP response.
	* You can set headers with `.header()` and set HTTP status code with `.status`.
	* This can also be set in `.text()`, `.json()` and so on.
	*
	* @see {@link https://hono.dev/docs/api/context#body}
	*
	* @example
	* ```ts
	* app.get('/welcome', (c) => {
	*   // Set headers
	*   c.header('X-Message', 'Hello!')
	*   c.header('Content-Type', 'text/plain')
	*   // Set HTTP status code
	*   c.status(201)
	*
	*   // Return the response body
	*   return c.body('Thank you for coming')
	* })
	* ```
	*/
	body = (data, arg, headers) => this.#newResponse(data, arg, headers);
	/**
	* `.text()` can render text as `Content-Type:text/plain`.
	*
	* @see {@link https://hono.dev/docs/api/context#text}
	*
	* @example
	* ```ts
	* app.get('/say', (c) => {
	*   return c.text('Hello!')
	* })
	* ```
	*/
	text = (text, arg, headers) => {
		return !this.#preparedHeaders && !this.#status && !arg && !headers && !this.finalized ? new Response(text) : this.#newResponse(text, arg, setDefaultContentType(TEXT_PLAIN, headers));
	};
	/**
	* `.json()` can render JSON as `Content-Type:application/json`.
	*
	* @see {@link https://hono.dev/docs/api/context#json}
	*
	* @example
	* ```ts
	* app.get('/api', (c) => {
	*   return c.json({ message: 'Hello!' })
	* })
	* ```
	*/
	json = (object, arg, headers) => {
		return this.#newResponse(JSON.stringify(object), arg, setDefaultContentType("application/json", headers));
	};
	html = (html, arg, headers) => {
		const res = (html) => this.#newResponse(html, arg, setDefaultContentType("text/html; charset=UTF-8", headers));
		return typeof html === "object" ? resolveCallback(html, HtmlEscapedCallbackPhase.Stringify, false, {}).then(res) : res(html);
	};
	/**
	* `.redirect()` can Redirect, default status code is 302.
	*
	* @see {@link https://hono.dev/docs/api/context#redirect}
	*
	* @example
	* ```ts
	* app.get('/redirect', (c) => {
	*   return c.redirect('/')
	* })
	* app.get('/redirect-permanently', (c) => {
	*   return c.redirect('/', 301)
	* })
	* ```
	*/
	redirect = (location, status) => {
		const locationString = String(location);
		this.header("Location", !/[^\x00-\xFF]/.test(locationString) ? locationString : encodeURI(locationString));
		return this.newResponse(null, status ?? 302);
	};
	/**
	* `.notFound()` can return the Not Found Response.
	*
	* @see {@link https://hono.dev/docs/api/context#notfound}
	*
	* @example
	* ```ts
	* app.get('/notfound', (c) => {
	*   return c.notFound()
	* })
	* ```
	*/
	notFound = () => {
		this.#notFoundHandler ??= () => createResponseInstance();
		return this.#notFoundHandler(this);
	};
};
// node_modules/hono/dist/compose.js
/**
* Compose middleware functions into a single function based on `koa-compose` package.
*
* @template E - The environment type.
*
* @param {[[Function, unknown], unknown][] | [[Function]][]} middleware - An array of middleware functions and their corresponding parameters.
* @param {ErrorHandler<E>} [onError] - An optional error handler function.
* @param {NotFoundHandler<E>} [onNotFound] - An optional not-found handler function.
*
* @returns {(context: Context, next?: Next) => Promise<Context>} - A composed middleware function.
*/
var compose = (middleware, onError, onNotFound) => {
	return (context, next) => {
		let index = -1;
		return dispatch(0);
		/**
		* Dispatch the middleware functions.
		*
		* @param {number} i - The current index in the middleware array.
		*
		* @returns {Promise<Context>} - A promise that resolves to the context.
		*/
		async function dispatch(i) {
			if (i <= index) throw new Error("next() called multiple times");
			index = i;
			let res;
			let isError = false;
			let handler;
			if (middleware[i]) {
				handler = middleware[i][0][0];
				context.req.routeIndex = i;
			} else handler = i === middleware.length && next || void 0;
			if (handler) try {
				res = await handler(context, () => dispatch(i + 1));
			} catch (err) {
				if (err instanceof Error && onError) {
					context.error = err;
					res = await onError(err, context);
					isError = true;
				} else throw err;
			}
			else if (context.finalized === false && onNotFound) res = await onNotFound(context);
			if (res && (context.finalized === false || isError)) context.res = res;
			return context;
		}
	};
};
// node_modules/hono/dist/helper/route/index.js
/**
* Get matched routes in the handler
*
* @param {Context} c - The context object
* @returns An array of matched routes
*
* @example
* ```ts
* import { matchedRoutes } from 'hono/route'
*
* app.use('*', async function logger(c, next) {
*   await next()
*   matchedRoutes(c).forEach(({ handler, method, path }, i) => {
*     const name = handler.name || (handler.length < 2 ? '[handler]' : '[middleware]')
*     console.log(
*       method,
*       ' ',
*       path,
*       ' '.repeat(Math.max(10 - path.length, 0)),
*       name,
*       i === c.req.routeIndex ? '<- respond from here' : ''
*     )
*   })
* })
* ```
*/
var matchedRoutes = (c) => c.req[GET_MATCH_RESULT][0].map(([[, route]]) => route);
/**
* Get the route path registered within the handler
*
* @param {Context} c - The context object
* @param {number} index - The index of the route from which to retrieve the path, similar to Array.prototype.at(), where a negative number is the index counted from the end of the matching route. Defaults to the current route index.
* @returns The route path registered within the handler
*
* @example
* ```ts
* import { routePath } from 'hono/route'
*
* app.use('*', (c, next) => {
*   console.log(routePath(c)) // '*'
*   console.log(routePath(c, -1)) // '/posts/:id'
*   return next()
* })
*
* app.get('/posts/:id', (c) => {
*   return c.text(routePath(c)) // '/posts/:id'
* })
* ```
*/
var routePath = (c, index) => matchedRoutes(c).at(index ?? c.req.routeIndex)?.path ?? "";
// node_modules/hono/dist/router.js
/**
* Array of supported HTTP methods.
*/
var METHODS = [
	"get",
	"post",
	"put",
	"delete",
	"options",
	"patch",
	"query"
];
/**
* Error message indicating that a route cannot be added because the matcher is already built.
*/
var MESSAGE_MATCHER_IS_ALREADY_BUILT = "Can not add a route since the matcher is already built.";
/**
* Error class representing an unsupported path error.
*/
var UnsupportedPathError = class extends Error {};
// node_modules/hono/dist/utils/constants.js
/**
* Constant used to mark a composed handler.
*/
var COMPOSED_HANDLER = "__COMPOSED_HANDLER";
// node_modules/hono/dist/utils/mount.js
var countTrailingSlashes = (path) => {
	let index = path.length;
	while (index > 0 && path.charCodeAt(index - 1) === 47) index--;
	return path.length - index;
};
var getPathPrefixLength = (c, pathPrefix, routePath) => {
	if (!/[:*]/.test(pathPrefix)) return pathPrefix.length;
	const path = c.req.path;
	const matchResult = c.req[GET_MATCH_RESULT];
	const paramNames = /* @__PURE__ */ new Set();
	let length = 0;
	for (const part of splitRoutingPath(pathPrefix)) {
		if (part[0] === ":" && part.endsWith("}?")) throw new Error(`mount(): Optional regular expression parameters are not supported in "${routePath}".`);
		const pattern = getPattern(part);
		if (pattern && pattern !== "*") {
			const name = pattern[1];
			if (paramNames.has(name)) throw new Error(`mount(): Duplicate path parameter "${name}" in "${routePath}".`);
			paramNames.add(name);
		}
		if (pattern && pattern !== "*" && pattern[2] !== true) {
			const value = matchResult.length === 2 ? matchResult[1][matchResult[0][c.req.routeIndex][1][pattern[1]]] : matchResult[0][c.req.routeIndex][1][pattern[1]];
			length += value.length + 1;
		} else if (pattern || part.endsWith("*")) {
			const end = path.indexOf("/", length + 1);
			length = end === -1 ? path.length : end;
		} else length += part.length + 1;
	}
	return length;
};
var createMountedRequest = (c, pathPrefix, routePath) => {
	if (/[^/]\*$/.test(routePath)) throw new Error(`mount(): Wildcard must follow "/" in "${routePath}".`);
	const prefixLength = getPathPrefixLength(c, pathPrefix, routePath);
	const path = c.req.path.slice(prefixLength) || "/";
	if (prefixLength > c.req.path.length || path[0] !== "/" || /\/(?:\.|%2e){1,2}(?:\/|$)/i.test(path)) throw new HTTPException(400, { message: "Invalid mounted path" });
	const rawUrl = c.req.raw.url;
	if (/^[^/?#]*\/\/[^/?#\\]*[?#\\]/.test(rawUrl)) throw new HTTPException(400, { message: "Invalid mounted path" });
	const rawPathEnd = rawUrl.search(/[?#]/);
	const rawTrailingSlashes = countTrailingSlashes(rawPathEnd === -1 ? rawUrl : rawUrl.slice(0, rawPathEnd));
	if (rawTrailingSlashes > 1 && countTrailingSlashes(c.req.path) === rawTrailingSlashes - 1) throw new HTTPException(400, { message: "Invalid mounted path" });
	const url = new URL(rawUrl);
	url.pathname = path.replace(/[\\\t\n\r]/g, encodeURIComponent);
	if (path.includes("%")) {}
	return new Request(url, c.req.raw);
};
// node_modules/hono/dist/hono-base.js
/**
* @module
* This module is the base module for the Hono object.
*/
var notFoundHandler = (c) => {
	return c.text("404 Not Found", 404);
};
var errorHandler = (err, c) => {
	if ("getResponse" in err) {
		const res = err.getResponse();
		return c.newResponse(res.body, res);
	}
	console.error(err);
	return c.text("Internal Server Error", 500);
};
var Hono$1 = class Hono {
	get;
	post;
	put;
	delete;
	options;
	patch;
	query;
	all;
	on;
	use;
	router;
	getPath;
	_basePath = "/";
	#path = "/";
	routes = [];
	constructor(options = {}) {
		[...METHODS, "all"].forEach((method) => {
			this[method] = (args1, ...args) => {
				const methodName = method.toUpperCase();
				if (typeof args1 === "string") this.#path = args1;
				else this.#addRoute(methodName, this.#path, args1);
				args.forEach((handler) => {
					this.#addRoute(methodName, this.#path, handler);
				});
				return this;
			};
		});
		this.on = (method, path, ...handlers) => {
			for (const p of [path].flat()) {
				this.#path = p;
				for (const m of [method].flat()) {
					const methodName = m.toUpperCase();
					for (const handler of handlers) this.#addRoute(methodName, this.#path, handler);
				}
			}
			return this;
		};
		this.use = (arg1, ...handlers) => {
			if (typeof arg1 === "string") this.#path = arg1;
			else {
				this.#path = "*";
				handlers.unshift(arg1);
			}
			handlers.forEach((handler) => {
				this.#addRoute("ALL", this.#path, handler);
			});
			return this;
		};
		const { strict, ...optionsWithoutStrict } = options;
		Object.assign(this, optionsWithoutStrict);
		this.getPath = strict ?? true ? options.getPath ?? getPath : getPathNoStrict;
	}
	#clone() {
		const clone = new Hono({
			router: this.router,
			getPath: this.getPath
		});
		clone.errorHandler = this.errorHandler;
		clone.#notFoundHandler = this.#notFoundHandler;
		clone.routes = this.routes;
		return clone;
	}
	#notFoundHandler = notFoundHandler;
	errorHandler = errorHandler;
	/**
	* `.route()` allows grouping other Hono instance in routes.
	*
	* @see {@link https://hono.dev/docs/api/routing#grouping}
	*
	* @param {string} path - base Path
	* @param {Hono} app - other Hono instance
	* @returns {Hono} routed Hono instance
	*
	* @example
	* ```ts
	* const app = new Hono()
	* const app2 = new Hono()
	*
	* app2.get("/user", (c) => c.text("user"))
	* app.route("/api", app2) // GET /api/user
	* ```
	*/
	route(path, app) {
		const subApp = this.basePath(path);
		app.routes.map((r) => {
			let handler;
			if (app.errorHandler === errorHandler) handler = r.handler;
			else {
				handler = async (c, next) => (await compose([], app.errorHandler)(c, () => r.handler(c, next))).res;
				handler[COMPOSED_HANDLER] = r.handler;
			}
			subApp.#addRoute(r.method, r.path, handler, r.basePath);
		});
		return this;
	}
	/**
	* `.basePath()` allows base paths to be specified.
	*
	* @see {@link https://hono.dev/docs/api/routing#base-path}
	*
	* @param {string} path - base Path
	* @returns {Hono} changed Hono instance
	*
	* @example
	* ```ts
	* const api = new Hono().basePath('/api')
	* ```
	*/
	basePath(path) {
		const subApp = this.#clone();
		subApp._basePath = mergePath(this._basePath, path);
		return subApp;
	}
	/**
	* `.onError()` handles an error and returns a customized Response.
	*
	* @see {@link https://hono.dev/docs/api/hono#error-handling}
	*
	* @param {ErrorHandler} handler - request Handler for error
	* @returns {Hono} changed Hono instance
	*
	* @example
	* ```ts
	* app.onError((err, c) => {
	*   console.error(`${err}`)
	*   return c.text('Custom Error Message', 500)
	* })
	* ```
	*/
	onError = (handler) => {
		this.errorHandler = handler;
		return this;
	};
	/**
	* `.notFound()` allows you to customize a Not Found Response.
	*
	* @see {@link https://hono.dev/docs/api/hono#not-found}
	*
	* @param {NotFoundHandler} handler - request handler for not-found
	* @returns {Hono} changed Hono instance
	*
	* @example
	* ```ts
	* app.notFound((c) => {
	*   return c.text('Custom 404 Message', 404)
	* })
	* ```
	*/
	notFound = (handler) => {
		this.#notFoundHandler = handler;
		return this;
	};
	/**
	* `.mount()` allows you to mount applications built with other frameworks into your Hono application.
	*
	* @deprecated Use `mount()` from `hono/mount` instead. `.mount()` will be removed in v5.
	*
	* @see {@link https://hono.dev/docs/api/hono#mount}
	*
	* @param {string} path - base Path
	* @param {Function} applicationHandler - other Request Handler
	* @param {MountOptions} [options] - options of `.mount()`
	* @returns {Hono} mounted Hono instance
	* @throws {Error} If automatic request rewriting encounters duplicate path parameter names or an optional regular expression parameter.
	* @throws {HTTPException} With status 400 if automatic request rewriting cannot safely preserve the routed path.
	*
	* @example
	* ```ts
	* import { Router as IttyRouter } from 'itty-router'
	* import { Hono } from 'hono'
	* // Create itty-router application
	* const ittyRouter = IttyRouter()
	* // GET /itty-router/hello
	* ittyRouter.get('/hello', () => new Response('Hello from itty-router'))
	*
	* const app = new Hono()
	* app.mount('/itty-router', ittyRouter.handle)
	* ```
	*
	* @example
	* ```ts
	* const app = new Hono()
	* // Send the request to another application without modification.
	* app.mount('/app', anotherApp, {
	*   replaceRequest: (req) => req,
	* })
	* ```
	*/
	mount(path, applicationHandler, options) {
		let replaceRequest;
		let optionHandler;
		if (options) {
			if (typeof options === "function") optionHandler = options;
			else {
				optionHandler = options.optionHandler;
				if (options.replaceRequest === false) replaceRequest = (request) => request;
				else replaceRequest = options.replaceRequest;
			}
		}
		const getOptions = optionHandler ? (c) => {
			const options = optionHandler(c);
			return Array.isArray(options) ? options : [options];
		} : (c) => {
			let executionContext = void 0;
			try {
				executionContext = c.executionCtx;
			} catch {}
			return [c.env, executionContext];
		};
		const defaultReplaceRequest = (c) => {
			const mountedRoutePath = routePath(c);
			return createMountedRequest(c, mountedRoutePath.replace(/\/?\*$/, ""), mountedRoutePath);
		};
		const handler = async (c, next) => {
			const res = await applicationHandler(replaceRequest ? replaceRequest(c.req.raw) : defaultReplaceRequest(c), ...getOptions(c));
			if (res) return res;
			await next();
		};
		this.#addRoute("ALL", mergePath(path, "*"), handler);
		return this;
	}
	#addRoute(method, path, handler, baseRoutePath) {
		path = mergePath(this._basePath, path);
		const r = {
			basePath: baseRoutePath !== void 0 ? mergePath(this._basePath, baseRoutePath) : this._basePath,
			path,
			method,
			handler
		};
		this.router.add(method, path, [handler, r]);
		this.routes.push(r);
	}
	#handleError(err, c) {
		if (err instanceof Error) return this.errorHandler(err, c);
		throw err;
	}
	#dispatch(request, executionCtx, env, method) {
		if (method === "HEAD") return (async () => new Response(null, await this.#dispatch(request, executionCtx, env, "GET")))();
		const path = this.getPath(request, { env });
		const matchResult = this.router.match(method, path);
		const c = new Context(request, {
			path,
			matchResult,
			env,
			executionCtx,
			notFoundHandler: this.#notFoundHandler
		});
		if (matchResult[0].length === 1) {
			let res;
			try {
				res = matchResult[0][0][0][0](c, async () => {
					c.res = await this.#notFoundHandler(c);
				});
			} catch (err) {
				return this.#handleError(err, c);
			}
			return res instanceof Promise ? res.then((resolved) => resolved || (c.finalized ? c.res : this.#notFoundHandler(c))).catch((err) => this.#handleError(err, c)) : res ?? this.#notFoundHandler(c);
		}
		const composed = compose(matchResult[0], this.errorHandler, this.#notFoundHandler);
		return (async () => {
			try {
				const context = await composed(c);
				if (!context.finalized) throw new Error("Context is not finalized. Did you forget to return a Response object or `await next()`?");
				return context.res;
			} catch (err) {
				return this.#handleError(err, c);
			}
		})();
	}
	/**
	* `.fetch()` will be entry point of your app.
	*
	* @see {@link https://hono.dev/docs/api/hono#fetch}
	*
	* @param {Request} request - request Object of request
	* @param {Env} env - env Object
	* @param {ExecutionContext} executionCtx - context of execution
	* @returns {Response | Promise<Response>} response of request
	*
	*/
	fetch = (request, ...rest) => {
		return this.#dispatch(request, rest[1], rest[0], request.method);
	};
	/**
	* `.request()` is a useful method for testing.
	* You can pass a URL or pathname to send a GET request.
	* app will return a Response object.
	* ```ts
	* test('GET /hello is ok', async () => {
	*   const res = await app.request('/hello')
	*   expect(res.status).toBe(200)
	* })
	* ```
	* @see https://hono.dev/docs/api/hono#request
	*/
	request = (input, requestInit, Env, executionCtx) => {
		if (input instanceof Request) return this.fetch(requestInit ? new Request(input, requestInit) : input, Env, executionCtx);
		input = input.toString();
		return this.fetch(new Request(/^https?:\/\//.test(input) ? input : `http://localhost${mergePath("/", input)}`, requestInit), Env, executionCtx);
	};
	/**
	* `.fire()` automatically adds a global fetch event listener.
	* This can be useful for environments that adhere to the Service Worker API, such as non-ES module Cloudflare Workers.
	* @deprecated
	* Use `fire` from `hono/service-worker` instead.
	* ```ts
	* import { Hono } from 'hono'
	* import { fire } from 'hono/service-worker'
	*
	* const app = new Hono()
	* // ...
	* fire(app)
	* ```
	* @see https://hono.dev/docs/api/hono#fire
	* @see https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API
	* @see https://developers.cloudflare.com/workers/reference/migrate-to-module-workers/
	*/
	fire = () => {
		addEventListener("fetch", (event) => {
			event.respondWith(this.#dispatch(event.request, event, void 0, event.request.method));
		});
	};
};
// node_modules/hono/dist/router/utils.js
var createNullObject = () => Object.create(null);
// node_modules/hono/dist/router/reg-exp-router/matcher.js
var emptyParam = [];
function match(method, path) {
	const matchers = this.buildAllMatchers();
	const match = ((method, path) => {
		const matcher = matchers[method] || matchers["ALL"];
		const staticMatch = matcher[2][path];
		if (staticMatch) return staticMatch;
		const match = path.match(matcher[0]);
		if (!match) return [[], emptyParam];
		const index = match.indexOf("", 1);
		return [matcher[1][index], match];
	});
	this.match = match;
	return match(method, path);
}
// node_modules/hono/dist/router/reg-exp-router/node.js
var LABEL_REG_EXP_STR = "[^/]+";
var ONLY_WILDCARD_REG_EXP_STR = "[^]*";
var TAIL_WILDCARD_REG_EXP_STR = "(?:|/[^]*)";
var PATH_ERROR = Symbol();
var regExpMetaChars = /* @__PURE__ */ new Set(".\\+*[^]$()");
/**
* Sort order:
* 1. literal
* 2. special pattern (e.g. :label{[0-9]+})
* 3. common label pattern (e.g. :label)
* 4. wildcard
*/
function compareKey(a, b) {
	if (a.length === 1) return b.length === 1 ? a < b ? -1 : 1 : -1;
	if (b.length === 1) return 1;
	if (a === "[^]*" || a === "(?:|/[^]*)") return b === "[^]*" ? -1 : 1;
	else if (b === "[^]*" || b === "(?:|/[^]*)") return -1;
	if (a === "[^/]+") return 1;
	else if (b === "[^/]+") return -1;
	return a.length === b.length ? a < b ? -1 : 1 : b.length - a.length;
}
var Node$1 = class Node {
	#index;
	#varIndex;
	#children = createNullObject();
	insert(tokens, index, paramMap, context, keys) {
		let node = this;
		for (let i = 0, len = tokens.length; i < len; i++) {
			const token = tokens[i];
			const pattern = token.length === 1 ? token === "*" ? i === len - 1 ? [
				"",
				"",
				ONLY_WILDCARD_REG_EXP_STR
			] : [
				"",
				"",
				LABEL_REG_EXP_STR
			] : null : token === "/*" ? [
				"",
				"",
				TAIL_WILDCARD_REG_EXP_STR
			] : token.match(/^\:([^\{\}]+)(?:\{(.+)\})?$/);
			let nextNode;
			if (pattern) {
				const name = pattern[1];
				let regexpStr = pattern[2] || "[^/]+";
				if (name && pattern[2]) {
					if (new RegExp(regexpStr).test("")) throw PATH_ERROR;
					regexpStr = regexpStr.replace(/^\((?!\?:)(?=[^)]+\)$)/, "(?:");
					if (/\((?!\?:)/.test(regexpStr)) throw PATH_ERROR;
					if (regexpStr.length === 1 && regExpMetaChars.has(regexpStr)) throw PATH_ERROR;
				}
				keys.push(regexpStr);
				nextNode = node.#children[regexpStr];
				if (!nextNode) {
					if (regexpStr !== "[^]*" && regexpStr !== "(?:|/[^]*)") {
						for (const k in node.#children) if ((regexpStr.length > 1 || k.length > 1) && k !== "[^]*" && k !== "(?:|/[^]*)") throw PATH_ERROR;
					}
					nextNode = node.#children[regexpStr] = new Node();
				}
				if (name !== "") {
					nextNode.#varIndex ??= context.varIndex++;
					paramMap.push([name, nextNode.#varIndex]);
				}
			} else {
				keys.push(token);
				nextNode = node.#children[token];
				if (!nextNode) {
					for (const k in node.#children) if (k.length > 1 && k !== "[^]*" && k !== "(?:|/[^]*)") throw PATH_ERROR;
					nextNode = node.#children[token] = new Node();
				}
			}
			node = nextNode;
		}
		if (node.#index !== void 0) throw PATH_ERROR;
		node.#index = index;
	}
	buildRegExpStr() {
		const strList = Object.keys(this.#children).sort(compareKey).map((k) => {
			const c = this.#children[k];
			const childStr = c.buildRegExpStr();
			return childStr === "" ? "" : (typeof c.#varIndex === "number" ? `(${k})@${c.#varIndex}` : regExpMetaChars.has(k) ? `\\${k}` : k) + childStr;
		}).filter(Boolean);
		if (typeof this.#index === "number" && this.#index !== -1) strList.unshift(`#${this.#index}`);
		if (strList.length === 0) return "";
		if (strList.length === 1) return strList[0];
		return "(?:" + strList.join("|") + ")";
	}
};
// node_modules/hono/dist/router/reg-exp-router/trie.js
var Trie = class {
	#context = { varIndex: 0 };
	#root = new Node$1();
	#index = 0;
	paths = createNullObject();
	insert(path, isStatic) {
		const keys = [];
		if (isStatic) {
			this.#root.insert(path.split(""), -1, [], this.#context, keys);
			this.paths[path] = [
				-1,
				[],
				keys
			];
			return;
		}
		const paramAssoc = [];
		const groups = [];
		let markedPath = path;
		for (let i = 0;;) {
			let replaced = false;
			markedPath = markedPath.replace(/\{(?:\{[\d,]+\}|[^}])+\}/g, (m) => {
				const mark = `@\\${i}`;
				groups[i] = [mark, m];
				i++;
				replaced = true;
				return mark;
			});
			if (!replaced) break;
		}
		/**
		*  - pattern (:label, :label{0-9]+}, ...)
		*  - /* wildcard
		*  - character
		*/
		const tokens = markedPath.match(/(?::[^\/]+)|(?:\/\*$)|./gs) || [];
		for (let i = groups.length - 1; i >= 0; i--) {
			const [mark] = groups[i];
			for (let j = tokens.length - 1; j >= 0; j--) if (tokens[j].indexOf(mark) !== -1) {
				tokens[j] = tokens[j].replace(mark, groups[i][1]);
				break;
			}
		}
		this.#root.insert(tokens, this.#index, paramAssoc, this.#context, keys);
		this.paths[path] = [
			this.#index++,
			paramAssoc,
			keys
		];
	}
	buildRegExp() {
		let regexp = this.#root.buildRegExpStr();
		if (regexp === "") return [
			/^$/,
			[],
			[]
		];
		let captureIndex = 0;
		const indexReplacementMap = [];
		const paramReplacementMap = [];
		regexp = regexp.replace(/#(\d+)|@(\d+)|\.\*\$/g, (_, handlerIndex, paramIndex) => {
			if (handlerIndex !== void 0) {
				indexReplacementMap[++captureIndex] = Number(handlerIndex);
				return "$()";
			}
			if (paramIndex !== void 0) {
				paramReplacementMap[Number(paramIndex)] = ++captureIndex;
				return "";
			}
			return "";
		});
		return [
			new RegExp(`^${regexp}`),
			indexReplacementMap,
			paramReplacementMap
		];
	}
};
// node_modules/hono/dist/router/reg-exp-router/router.js
function endsWithWildcard(keys) {
	const tail = keys[keys.length - 1];
	return tail === "[^]*" || tail === "(?:|/[^]*)";
}
function covers(wildcard, target) {
	const last = wildcard.length - 1;
	for (let i = 0; i < last; i++) if (wildcard[i] !== target[i]) return false;
	return wildcard[last] === "[^]*" || target.length === last || target[last] === "/";
}
var RegExpRouter = class {
	name = "RegExpRouter";
	#handlers;
	#tries;
	constructor() {
		this.#handlers = { ["ALL"]: [] };
		this.#tries = { ["ALL"]: new Trie() };
	}
	#insertPath(method, path) {
		try {
			this.#tries[method].insert(path, !/\*|\/:/.test(path));
		} catch (e) {
			throw e === PATH_ERROR ? new UnsupportedPathError(path) : e;
		}
	}
	add(method, path, handler) {
		const handlers = this.#handlers;
		if (!handlers) throw new Error(MESSAGE_MATCHER_IS_ALREADY_BUILT);
		const tries = this.#tries;
		if (!handlers[method]) {
			tries[method] = new Trie();
			handlers[method] = [...handlers["ALL"]];
			for (const p in tries["ALL"].paths) this.#insertPath(method, p);
		}
		if (path === "/*") path = "*";
		const methods = method === "ALL" ? Object.keys(handlers) : [method];
		const paths = checkOptionalParameter(path) || [path];
		for (const path of paths) for (const m of methods) {
			if (!tries[m].paths[path]) this.#insertPath(m, path);
			handlers[m].push([handler, path]);
		}
	}
	match = match;
	buildAllMatchers() {
		const matchers = createNullObject();
		for (const method of Object.keys(this.#handlers)) matchers[method] = this.#buildMatcher(method);
		this.#handlers = this.#tries = void 0;
		return matchers;
	}
	#buildMatcher(method) {
		const handlers = this.#handlers[method];
		const trie = this.#tries[method];
		const staticMap = createNullObject();
		const handlerData = [];
		const [regexp, indexReplacementMap, paramReplacementMap] = trie.buildRegExp();
		const own = createNullObject();
		const entries = handlers.map(([h, p], i) => {
			(own[p] ??= []).push(i);
			return [h, trie.paths[p][1].reduceRight((map, [key, varIndex]) => {
				map[key] = paramReplacementMap[varIndex];
				return map;
			}, createNullObject())];
		});
		const wildcards = Object.keys(own).filter((p) => endsWithWildcard(trie.paths[p][2]));
		for (const path in trie.paths) {
			const [index, , keys] = trie.paths[path];
			const indexes = [...own[path]];
			for (const p of wildcards) if (p !== path && covers(trie.paths[p][2], keys)) indexes.push(...own[p]);
			const data = indexes.sort((a, b) => a - b).map((i) => entries[i]);
			if (index === -1) {
				const last = Math.max(-1, ...data.flatMap(([, map]) => Object.values(map)));
				staticMap[path] = [data, last === -1 ? emptyParam : path.match(regexp).slice(0, last + 1)];
			} else handlerData[index] = data;
		}
		return [
			regexp,
			indexReplacementMap.map((i) => handlerData[i]),
			staticMap
		];
	}
};
// node_modules/hono/dist/router/smart-router/router.js
var SmartRouter = class {
	name = "SmartRouter";
	#routers = [];
	#routes = [];
	constructor(init) {
		this.#routers = init.routers;
	}
	add(method, path, handler) {
		if (!this.#routes) throw new Error(MESSAGE_MATCHER_IS_ALREADY_BUILT);
		this.#routes.push([
			method,
			path,
			handler
		]);
	}
	match(method, path) {
		if (!this.#routes) throw new Error("Fatal error");
		const routers = this.#routers;
		const routes = this.#routes;
		const len = routers.length;
		let i = 0;
		let res;
		for (; i < len; i++) {
			const router = routers[i];
			try {
				for (let i = 0, len = routes.length; i < len; i++) router.add(...routes[i]);
				res = router.match(method, path);
			} catch (e) {
				if (e instanceof UnsupportedPathError) continue;
				throw e;
			}
			this.match = router.match.bind(router);
			this.#routers = [router];
			this.#routes = void 0;
			break;
		}
		if (i === len) throw new Error("Fatal error");
		this.name = `SmartRouter + ${this.activeRouter.name}`;
		return res;
	}
	get activeRouter() {
		if (this.#routes || this.#routers.length !== 1) throw new Error("No active router has been determined yet.");
		return this.#routers[0];
	}
};
// node_modules/hono/dist/router/trie-router/node.js
var emptyParams = createNullObject();
var order = 0;
var Node = class Node {
	#methods = [];
	#children = createNullObject();
	#patterns = [];
	#pattern;
	#params = emptyParams;
	insert(method, path, handler) {
		let curNode = this;
		const parts = splitRoutingPath(path);
		const possibleKeys = /* @__PURE__ */ new Set();
		let i = 0;
		for (const p of parts) {
			const nextP = parts[++i];
			const pattern = getPattern(p, nextP) || (nextP === void 0 && p && p.indexOf("*") === p.length - 1 ? p : null);
			const isParam = Array.isArray(pattern);
			const key = isParam ? pattern[0] : pattern || p;
			const child = curNode.#children[key] ||= new Node();
			if (pattern && !child.#pattern) {
				child.#pattern = pattern;
				curNode.#patterns.push(child);
			}
			curNode = child;
			if (isParam) possibleKeys.add(pattern[1]);
		}
		curNode.#methods.push({ [method]: {
			handler,
			possibleKeys: [...possibleKeys],
			score: ++order
		} });
	}
	#pushHandlerSets(handlerSets, node, method, nodeParams, params) {
		for (let i = 0, len = node.#methods.length; i < len; i++) {
			const m = node.#methods[i];
			const handlerSet = m[method] || m["ALL"];
			if (handlerSet) {
				handlerSet.params = createNullObject();
				handlerSets.push(handlerSet);
				for (let i = 0, len = handlerSet.possibleKeys.length; i < len; i++) {
					const key = handlerSet.possibleKeys[i];
					handlerSet.params[key] = params?.[key] && !i ? params[key] : nodeParams[key] ?? params?.[key];
				}
			}
		}
	}
	search(method, path) {
		const handlerSets = [];
		this.#params = emptyParams;
		let curNodes = [this];
		const parts = splitPath(path);
		const curNodesQueue = [];
		const len = parts.length;
		let partOffsets = null;
		for (let i = 0; i < len; i++) {
			const part = parts[i];
			const isLast = i === len - 1;
			const tempNodes = [];
			for (let j = 0, len2 = curNodes.length; j < len2; j++) {
				const node = curNodes[j];
				const nextNode = node.#children[part];
				if (nextNode) {
					nextNode.#params = node.#params;
					if (isLast) {
						if (nextNode.#children["*"]) this.#pushHandlerSets(handlerSets, nextNode.#children["*"], method, node.#params);
						this.#pushHandlerSets(handlerSets, nextNode, method, node.#params);
					} else tempNodes.push(nextNode);
				}
				for (const child of node.#patterns) {
					const pattern = child.#pattern;
					const params = node.#params === emptyParams ? {} : { ...node.#params };
					if (typeof pattern === "string") {
						if (pattern === "*" || part.startsWith(pattern.slice(0, -1))) {
							this.#pushHandlerSets(handlerSets, child, method, node.#params);
							if (pattern === "*") {
								child.#params = params;
								tempNodes.push(child);
							}
						}
						continue;
					}
					const [, name, matcher] = pattern;
					if (!part && matcher === true) continue;
					if (matcher !== true) {
						if (!partOffsets) {
							partOffsets = [];
							let offset = path[0] === "/" ? 1 : 0;
							for (let p = 0; p < len; p++) {
								partOffsets[p] = offset;
								offset += parts[p].length + 1;
							}
						}
						const restPathString = path.slice(partOffsets[i]);
						const m = matcher.exec(restPathString);
						if (m) {
							if (!Object.hasOwn(params, name)) params[name] = m[0];
							this.#pushHandlerSets(handlerSets, child, method, node.#params, params);
							if (m[0].length === restPathString.length && child.#children["*"]) this.#pushHandlerSets(handlerSets, child.#children["*"], method, node.#params, params);
							for (const _ in child.#children) {
								child.#params = params;
								const componentCount = m[0].match(/\//g)?.length ?? 0;
								(curNodesQueue[componentCount] ||= []).push(child);
								break;
							}
							continue;
						}
					}
					if (matcher === true || matcher.test(part)) {
						if (!Object.hasOwn(params, name)) params[name] = part;
						if (isLast) {
							this.#pushHandlerSets(handlerSets, child, method, params, node.#params);
							if (child.#children["*"]) this.#pushHandlerSets(handlerSets, child.#children["*"], method, params, node.#params);
						} else {
							child.#params = params;
							tempNodes.push(child);
						}
					}
				}
			}
			const shifted = curNodesQueue.shift();
			curNodes = shifted ? tempNodes.concat(shifted) : tempNodes;
		}
		if (handlerSets[1]) handlerSets.sort((a, b) => {
			return a.score - b.score;
		});
		return [handlerSets.map(({ handler, params }) => [handler, params])];
	}
};
// node_modules/hono/dist/router/trie-router/router.js
var TrieRouter = class {
	name = "TrieRouter";
	#node = new Node();
	add(method, path, handler) {
		for (const result of checkOptionalParameter(path) || [path]) this.#node.insert(method, result, handler);
	}
	match(method, path) {
		return this.#node.search(method, path);
	}
};
// node_modules/hono/dist/hono.js
/**
* The Hono class extends the functionality of the HonoBase class.
* It sets up routing and allows for custom options to be passed.
*
* @template E - The environment type.
* @template S - The schema type.
* @template BasePath - The base path type.
*/
var Hono = class extends Hono$1 {
	/**
	* Creates an instance of the Hono class.
	*
	* @param options - Optional configuration options for the Hono instance.
	*/
	constructor(options = {}) {
		super(options);
		this.router = options.router ?? new SmartRouter({ routers: [new RegExpRouter(), new TrieRouter()] });
	}
};
// src/data/destinations.ts
var img$5 = (name) => `/images/${name}.webp`;
img$5("ladakh"), img$5("ladakh"), img$5("trek"), img$5("spiti"), img$5("kashmir"), img$5("kashmir"), img$5("kashmir"), img$5("trek"), img$5("village"), img$5("spiti"), img$5("rajasthan"), img$5("rajasthan"), img$5("desert"), img$5("food"), img$5("safari"), img$5("kerala"), img$5("houseboat"), img$5("kerala"), img$5("tea"), img$5("food"), img$5("himachal"), img$5("himachal"), img$5("village"), img$5("spiti"), img$5("trek"), img$5("uttarakhand"), img$5("uttarakhand"), img$5("trek"), img$5("village"), img$5("safari"), img$5("meghalaya"), img$5("meghalaya"), img$5("village"), img$5("tea"), img$5("food"), img$5("sikkim"), img$5("sikkim"), img$5("spiti"), img$5("uttarakhand"), img$5("village"), img$5("goa"), img$5("goa"), img$5("food"), img$5("houseboat"), img$5("varanasi"), img$5("varanasi"), img$5("food"), img$5("golden"), img$5("maharashtra"), img$5("maharashtra"), img$5("safari"), img$5("trek"), img$5("karnataka"), img$5("karnataka"), img$5("tea"), img$5("safari"), img$5("food");
// src/data/tours-himalaya.ts
var img$4 = (name) => `/images/${name}.webp`;
var d$2 = (day, title, destination, body, activities, distance, stay, meals, image, elevation) => ({
	day,
	title,
	destination,
	body,
	activities,
	distance,
	stay,
	meals,
	image,
	elevation
});
var HIMALAYAN_TOURS = [
	{
		slug: "ladakh-high-passes",
		title: "Ladakh: High Passes & Quiet Lakes",
		destinationSlugs: ["ladakh"],
		destinationLabel: "Ladakh",
		days: 8,
		nights: 7,
		price: 74500,
		groupMax: 12,
		category: "Adventure",
		difficulty: "Moderate",
		popularity: 98,
		months: [
			"May",
			"Jun",
			"Jul",
			"Aug",
			"Sep"
		],
		badge: "Signature journey",
		summary: "Cross Khardung La, sleep beside Pangong Tso and spend unhurried mornings in the monasteries of the Indus valley.",
		overview: "A classic first journey into Ladakh, paced properly for altitude. Two nights in Leh at the start give your body time to adjust before we head over the high passes toward Nubra and Pangong. Mornings are for monasteries and lakes; afternoons leave room for tea, short walks and doing very little at 3,500 metres.",
		highlights: [
			"Two acclimatisation nights in Leh before any high pass",
			"Sunrise at Thiksey Monastery with a local guide",
			"Khardung La (5,359 m) and the orchards of Nubra",
			"A night beside Pangong Tso in a heated eco-camp",
			"Slow morning in Turtuk, a village on the old Silk Road"
		],
		itinerary: [
			d$2(1, "Arrive in Leh. Go slowly.", "Leh", "Fly into Leh and transfer to your guesthouse. The rest of the day is deliberately empty: hydrate, rest and take a short evening walk along Changspa Lane.", [
				"Airport transfer",
				"Gentle orientation walk",
				"Optional sunset at Shanti Stupa"
			], "0 km", "Boutique guesthouse in Leh", "Dinner", img$4("village"), "3,500 m"),
			d$2(2, "Blessing at Thiksey, then the Indus valley", "Leh · Thiksey · Hemis", "An early start for morning prayers at Thiksey Monastery, followed by the peaceful courtyards of Hemis. Return to Leh for a free afternoon.", [
				"Dawn prayer visit at Thiksey",
				"Hemis Monastery",
				"Leh Palace and old bazaar"
			], "70 km", "Boutique guesthouse in Leh", "Breakfast, lunch", img$4("spiti"), "3,600 m"),
			d$2(3, "The Sham Valley and its quiet villages", "Leh · Likir · Alchi · Basgo", "Follow the Indus downstream to Likir, Alchi and Basgo. The driving is short, with long stops for art, apricot orchards and lunch in a village home.", [
				"Likir Monastery",
				"Alchi wall paintings",
				"Home-cooked lunch in a Ladakhi house"
			], "130 km", "Boutique guesthouse in Leh", "Breakfast, lunch, dinner", img$4("ladakh"), "3,200 m"),
			d$2(4, "Over Khardung La to Nubra", "Leh · Khardung La · Hunder", "Cross one of the world’s highest motorable passes and descend into the Nubra valley. After lunch, walk through Hunder’s white desert and its old willow groves.", [
				"Photo stop at Khardung La",
				"Hunder dunes walk",
				"Optional short camel ride"
			], "125 km", "Family-run resort in Hunder", "Breakfast, lunch, dinner", img$4("trek"), "5,359 m pass"),
			d$2(5, "Turtuk, at the edge of the map", "Hunder · Turtuk · Hunder", "Drive west along the Shyok to Turtuk, a Balti village that opened to visitors only in 2010. Explore its stone lanes, apricot orchards and small museum with a local host.", [
				"Guided walk through Turtuk",
				"Family lunch in the village",
				"Free evening in Hunder"
			], "170 km", "Family-run resort in Hunder", "Breakfast, lunch, dinner", img$4("village"), "3,100 m"),
			d$2(6, "The Shyok road to Pangong Tso", "Hunder · Shyok · Pangong Tso", "Take the dramatic Shyok route to Pangong Tso. Arrive in the afternoon, settle into your camp and walk to the shoreline for the changing light.", [
				"Scenic drive along the Shyok",
				"Pangong shoreline walk",
				"Star-gazing after dinner"
			], "230 km", "Heated eco-camp at Spangmik", "Breakfast, lunch, dinner", img$4("ladakh"), "4,250 m"),
			d$2(7, "Pangong sunrise, back over Chang La", "Pangong Tso · Chang La · Leh", "Catch first light on the lake before the day-trippers arrive, then cross Chang La back toward Leh. The evening is yours for last-minute shopping or a quiet café.", [
				"Sunrise by Pangong Tso",
				"Chang La pass",
				"Free evening in Leh"
			], "225 km", "Boutique guesthouse in Leh", "Breakfast, lunch", img$4("trek"), "5,360 m pass"),
			d$2(8, "Flights home", "Leh", "A slow breakfast and an airport transfer timed to your flight. If your flight leaves late, we will hold a day room where possible.", ["Airport transfer"], "10 km", "—", "Breakfast", img$4("ladakh"), "3,500 m")
		],
		inclusions: [
			"Seven nights in small hotels, guesthouses and camps",
			"Daily breakfast, five lunches and four dinners",
			"Private comfortable SUV and local driver throughout",
			"English-speaking local guide from arrival to departure",
			"Inner Line Permits for Nubra and Pangong",
			"All airport transfers in Leh"
		],
		exclusions: [
			"Flights to and from Leh",
			"Travel insurance (strongly recommended)",
			"Personal expenses, tips and laundry",
			"Any activity marked optional",
			"Lunches and dinners not listed"
		],
		accommodation: "Three nights in a boutique guesthouse in Leh, two nights in a family-run resort in Hunder, one night in a heated eco-camp at Pangong and one final night in Leh. Rooms are on twin-sharing basis; hot water may be limited at the eco-camp.",
		requirements: [
			"A reasonable level of fitness and no recent heart or respiratory condition without medical advice",
			"One full day of rest on arrival is mandatory for this route",
			"Carry a valid government photo ID for permits",
			"Pack layers, sun protection and any personal medication in hand baggage"
		],
		gallery: [
			img$4("ladakh"),
			img$4("trek"),
			img$4("spiti"),
			img$4("village")
		],
		departures: [
			{
				date: "2027-05-08",
				totalSeats: 12,
				seatsLeft: 8,
				status: "available"
			},
			{
				date: "2027-06-12",
				totalSeats: 12,
				seatsLeft: 4,
				status: "filling-fast"
			},
			{
				date: "2027-07-10",
				totalSeats: 12,
				seatsLeft: 0,
				status: "sold-out"
			},
			{
				date: "2027-08-14",
				totalSeats: 12,
				seatsLeft: 0,
				status: "waitlist"
			},
			{
				date: "2027-09-11",
				totalSeats: 12,
				seatsLeft: 9,
				status: "available"
			}
		]
	},
	{
		slug: "spiti-edge-of-the-map",
		title: "Spiti: Monasteries at the Edge of the Map",
		destinationSlugs: ["himachal-pradesh"],
		destinationLabel: "Himachal Pradesh",
		days: 7,
		nights: 6,
		price: 56e3,
		groupMax: 10,
		category: "Adventure",
		difficulty: "Challenging",
		popularity: 91,
		months: [
			"Jun",
			"Jul",
			"Aug",
			"Sep"
		],
		summary: "A high-altitude road journey through Kinnaur and Spiti, with monastery mornings, village homestays and one night under the stars at Chandratal.",
		overview: "This is a journey for people who like long mountain roads and simple comforts. We cross from the green Kinnaur valley into the cold desert of Spiti, travel slowly over high passes and sleep in family-run homestays. Landslides and weather are part of life here; your guide carries a flexible plan.",
		highlights: [
			"Nako Lake and the old monastery at Tabo",
			"Sunset from Dhankar Monastery above the Spiti river",
			"Key Monastery and the village of Kibber",
			"One night beside Chandratal under a wide sky",
			"A local family lunch in a Spiti village"
		],
		itinerary: [
			d$2(1, "From Chandigarh into the hills", "Chandigarh · Shimla", "Meet in Chandigarh and drive up to Shimla through pine forest and cloud. The evening is free to walk the Ridge.", ["Scenic drive to Shimla", "Evening on the Ridge"], "115 km", "Heritage guesthouse in Shimla", "Dinner", img$4("himachal"), "2,200 m"),
			d$2(2, "Into Kinnaur", "Shimla · Sarahan · Kalpa", "Follow the Sutlej valley past hydro projects and orchards to Kalpa, where the Kinner Kailash range fills the sky.", ["Bhimakali Temple at Sarahan", "Kalpa monastery and apple orchards"], "220 km", "Small hotel in Kalpa", "Breakfast, dinner", img$4("village"), "2,900 m"),
			d$2(3, "Kalpa to Tabo across the passes", "Kalpa · Nako · Sumdo · Tabo", "A long, spectacular day over Nako and through the Sutlej gorge into Spiti. Arrive at Tabo’s old monastery as the light softens.", [
				"Nako Lake",
				"Tabo Monastery",
				"Village walk in Tabo"
			], "195 km", "Family homestay in Tabo", "Breakfast, lunch, dinner", img$4("spiti"), "3,280 m"),
			d$2(4, "Dhankar and Kaza", "Tabo · Dhankar · Kaza", "Visit Dhankar’s cliffside monastery in the morning, then continue to Kaza, the main town of Spiti, with stops along the river.", [
				"Dhankar Monastery",
				"Local lunch in a village",
				"Kaza market"
			], "90 km", "Small guesthouse in Kaza", "Breakfast, lunch, dinner", img$4("spiti"), "3,800 m"),
			d$2(5, "Key, Kibber and the high villages", "Kaza · Key · Kibber · Langza", "A day among Spiti’s best-known villages: Key Monastery, the fields of Kibber and the fossil-rich slopes of Langza.", [
				"Morning at Key Monastery",
				"Walk in Kibber village",
				"Fossil-hunting with a local guide"
			], "80 km", "Small guesthouse in Kaza", "Breakfast, lunch, dinner", img$4("village"), "4,400 m"),
			d$2(6, "Over Kunzum La to Chandratal", "Kaza · Kunzum La · Chandratal", "Cross Kunzum La and descend toward the crescent moon lake, where we camp for the night. Bring a head torch and warm layers.", [
				"Kunzum La pass",
				"Evening walk at Chandratal",
				"Campsite dinner"
			], "75 km", "Dome tents at Chandratal", "Breakfast, lunch, dinner", img$4("trek"), "4,550 m pass"),
			d$2(7, "Chandratal to Manali", "Chandratal · Batal · Manali", "A slow morning by the lake, then the rough road over Rohtang’s approach to Manali, where the trip ends after lunch.", [
				"Sunrise at Chandratal",
				"Drive to Manali",
				"Trip ends in Manali"
			], "120 km", "—", "Breakfast, lunch", img$4("himachal"), "2,050 m")
		],
		inclusions: [
			"Six nights in small hotels, homestays and camps",
			"Daily breakfast and dinner; five packed or local lunches",
			"Private SUV with an experienced hill driver",
			"Local English-speaking guide throughout",
			"Inner Line Permits and camping fees",
			"Oxygen cylinder and basic first-aid kit in the vehicle"
		],
		exclusions: [
			"Travel to Chandigarh and from Manali",
			"Travel insurance",
			"Personal expenses and tips",
			"Any hotel stay in Manali after trip end"
		],
		accommodation: "A mix of small heritage guesthouses, family homestays and one night in dome tents at Chandratal. Bathrooms are private in Shimla, Kalpa, Tabo and Kaza, and shared at the Chandratal camp. Hot water is not guaranteed at high altitude.",
		requirements: [
			"Good fitness and comfort with long, bumpy mountain drives",
			"Not recommended for travellers with serious heart, lung or knee conditions",
			"Carry a valid government photo ID",
			"Pack warm layers, a head torch, sunscreen and personal medication"
		],
		gallery: [
			img$4("spiti"),
			img$4("himachal"),
			img$4("village"),
			img$4("trek")
		],
		departures: [
			{
				date: "2027-06-19",
				totalSeats: 10,
				seatsLeft: 6,
				status: "available"
			},
			{
				date: "2027-07-17",
				totalSeats: 10,
				seatsLeft: 3,
				status: "filling-fast"
			},
			{
				date: "2027-08-21",
				totalSeats: 10,
				seatsLeft: 7,
				status: "available"
			},
			{
				date: "2027-09-18",
				totalSeats: 10,
				seatsLeft: 0,
				status: "waitlist"
			}
		]
	},
	{
		slug: "kashmir-saffron-valleys",
		title: "Kashmir: Saffron Valleys & Still Waters",
		destinationSlugs: ["kashmir"],
		destinationLabel: "Kashmir",
		days: 6,
		nights: 5,
		price: 48900,
		groupMax: 10,
		category: "Honeymoon",
		difficulty: "Easy",
		popularity: 94,
		months: [
			"Apr",
			"May",
			"Jun",
			"Sep",
			"Oct"
		],
		summary: "Houseboat mornings on Dal Lake, meadow walks in Gulmarg and the saffron country of Pampore — a gentle first journey into Kashmir.",
		overview: "Kashmir rewards a slow pace. This six-day journey keeps drives short and afternoons open, mixing a night on a heritage houseboat with meadow time in Gulmarg and two nights in the Pahalgam valley. It works beautifully for couples, and just as well for friends who like long walks and longer lunches.",
		highlights: [
			"A night afloat on a heritage houseboat on Dal Lake",
			"Shikara ride through the floating gardens at dawn",
			"Gulmarg meadows by gondola or on foot",
			"Saffron fields and walnut wood workshops near Pahalgam",
			"Slow mornings in the Lidder valley"
		],
		itinerary: [
			d$2(1, "Srinagar, from the water", "Srinagar", "Arrive in Srinagar and transfer to your houseboat on Dal Lake. In the late afternoon, take a shikara through the floating gardens and back for a home-cooked dinner.", [
				"Airport transfer",
				"Sunset shikara ride",
				"Dinner on the houseboat"
			], "15 km", "Heritage houseboat on Dal Lake", "Dinner", img$4("kashmir"), "1,585 m"),
			d$2(2, "Mughal gardens and the old city", "Srinagar", "Visit Nishat Bagh and Shalimar Bagh in the morning, then walk the old city’s spice lanes and see papier-mâché being painted.", [
				"Nishat Bagh",
				"Shalimar Bagh",
				"Old city walk and craft workshop"
			], "40 km", "Boutique hotel in Srinagar", "Breakfast, lunch", img$4("village"), "1,585 m"),
			d$2(3, "A day in Gulmarg", "Srinagar · Gulmarg · Srinagar", "Drive to Gulmarg after breakfast. Take the gondola to Kongdoori if weather allows, or walk the meadow trail with a local guide.", [
				"Gondola ride (weather permitting)",
				"Meadow walk",
				"Free time in Gulmarg"
			], "100 km", "Boutique hotel in Srinagar", "Breakfast, dinner", img$4("trek"), "2,730 m"),
			d$2(4, "Saffron fields to Pahalgam", "Srinagar · Pampore · Pahalgam", "Stop at the saffron fields of Pampore and a walnut wood workshop before following the Lidder river up to Pahalgam.", [
				"Pampore saffron fields",
				"Walnut wood carving workshop",
				"Evening by the Lidder"
			], "95 km", "Riverside resort in Pahalgam", "Breakfast, lunch, dinner", img$4("kashmir"), "2,130 m"),
			d$2(5, "The Lidder valley", "Pahalgam · Aru · Betaab · Pahalgam", "A relaxed day exploring the meadows and pine forest around Pahalgam. Pack a picnic and walk at your own pace with your guide.", [
				"Aru Valley",
				"Betaab Valley",
				"Picnic lunch by the river"
			], "45 km", "Riverside resort in Pahalgam", "Breakfast, lunch, dinner", img$4("trek"), "2,400 m"),
			d$2(6, "Back to Srinagar", "Pahalgam · Srinagar", "Return to Srinagar for your onward flight, with time for a last cup of kahwa before the airport transfer.", ["Scenic drive to Srinagar", "Airport transfer"], "95 km", "—", "Breakfast", img$4("kashmir"), "1,585 m")
		],
		inclusions: [
			"Five nights in a houseboat, boutique hotel and riverside resort",
			"Daily breakfast, four lunches and four dinners",
			"Private car with driver throughout",
			"Local English-speaking guide",
			"One sunset shikara ride on Dal Lake",
			"All airport transfers in Srinagar"
		],
		exclusions: [
			"Flights to and from Srinagar",
			"Gondola tickets in Gulmarg",
			"Pony or sled charges",
			"Travel insurance",
			"Personal expenses and tips"
		],
		accommodation: "One night on a heritage houseboat on Dal Lake, two nights in a small boutique hotel in Srinagar and two nights in a riverside resort in Pahalgam. All rooms are twin or double sharing with private bathrooms.",
		requirements: [
			"Easy walking fitness; some meadow paths are uneven",
			"Carry a valid government photo ID",
			"Pack a warm layer for evenings and mornings",
			"Gulmarg gondola and some roads depend on weather"
		],
		gallery: [
			img$4("kashmir"),
			img$4("trek"),
			img$4("village"),
			img$4("spiti")
		],
		departures: [
			{
				date: "2027-04-10",
				totalSeats: 10,
				seatsLeft: 8,
				status: "available"
			},
			{
				date: "2027-05-15",
				totalSeats: 10,
				seatsLeft: 3,
				status: "filling-fast"
			},
			{
				date: "2027-06-19",
				totalSeats: 10,
				seatsLeft: 6,
				status: "available"
			},
			{
				date: "2027-09-11",
				totalSeats: 10,
				seatsLeft: 9,
				status: "available"
			},
			{
				date: "2027-10-09",
				totalSeats: 10,
				seatsLeft: 0,
				status: "waitlist"
			}
		]
	},
	{
		slug: "uttarakhand-valley-of-flowers",
		title: "Uttarakhand: Valley of Flowers & Riverside Days",
		destinationSlugs: ["uttarakhand"],
		destinationLabel: "Uttarakhand",
		days: 6,
		nights: 5,
		price: 47900,
		groupMax: 12,
		category: "Wildlife & nature",
		difficulty: "Moderate",
		popularity: 86,
		months: [
			"May",
			"Jun",
			"Sep",
			"Oct"
		],
		summary: "A gentle Himalayan trek into the Valley of Flowers, balanced with riverside stays in Rishikesh and a morning safari at Rajaji.",
		overview: "This journey pairs one of the Himalayas’ great walks with genuinely restful places to return to. We spend two nights in Rishikesh, trek to the Valley of Flowers with a naturalist, then drive back through the Garhwal hills for a morning jeep safari in Rajaji Tiger Reserve. The trek is moderate, with one long day on foot.",
		highlights: [
			"A full day in the Valley of Flowers with a naturalist",
			"Two nights at a quiet riverside lodge in Rishikesh",
			"Sunrise over the Garhwal peaks from Joshimath",
			"A morning jeep safari in Rajaji Tiger Reserve",
			"Local Kumaoni and Garhwali meals along the way"
		],
		itinerary: [
			d$2(1, "Arrive in Rishikesh", "Rishikesh", "Arrive in Dehradun and drive to a quiet riverside lodge outside the town centre. Evening aarti on the river, then dinner at the lodge.", [
				"Airport or station transfer",
				"Riverside aarti",
				"Welcome dinner"
			], "35 km", "Riverside lodge near Rishikesh", "Dinner", img$4("uttarakhand"), "340 m"),
			d$2(2, "Up into Garhwal", "Rishikesh · Devprayag · Joshimath", "Follow the Ganga upstream through Devprayag and Srinagar to Joshimath. Short walks and tea stops break up the drive.", [
				"Devprayag confluence",
				"Drive through the Alaknanda valley",
				"Evening at Joshimath"
			], "255 km", "Small hotel in Joshimath", "Breakfast, dinner", img$4("trek"), "1,875 m"),
			d$2(3, "Trek to Ghangaria", "Govindghat · Ghangaria", "Drive to Govindghat after breakfast and trek gently uphill to Ghangaria, the trailhead village for the Valley of Flowers.", [
				"Drive to Govindghat",
				"Trek to Ghangaria (approx. 4 hours)",
				"Rest and acclimatisation"
			], "20 km drive, 9 km trek", "Family guesthouse in Ghangaria", "Breakfast, lunch, dinner", img$4("trek"), "3,050 m"),
			d$2(4, "The Valley of Flowers", "Ghangaria · Valley of Flowers · Ghangaria", "An early start for the valley. Walk at a naturalist’s pace, stopping to identify flowers and watch for Himalayan birds. Return to Ghangaria by late afternoon.", [
				"Guided full-day trek in the Valley of Flowers",
				"Picnic lunch",
				"Return to Ghangaria"
			], "8 km trek", "Family guesthouse in Ghangaria", "Breakfast, lunch, dinner", img$4("village"), "3,650 m"),
			d$2(5, "Down to Rudraprayag", "Ghangaria · Govindghat · Rudraprayag", "Trek down to Govindghat and drive back through the Alaknanda valley to Rudraprayag, where the Mandakini meets the Alaknanda.", [
				"Trek down to Govindghat (approx. 3 hours)",
				"Drive to Rudraprayag",
				"Free evening"
			], "10 km trek, 75 km drive", "Riverside guesthouse in Rudraprayag", "Breakfast, lunch, dinner", img$4("uttarakhand"), "610 m"),
			d$2(6, "Safari and farewell", "Rudraprayag · Rajaji · Rishikesh / Dehradun", "Leave early for a morning jeep safari in Rajaji Tiger Reserve, then continue to Rishikesh or Dehradun for your onward journey.", [
				"Morning jeep safari",
				"Lunch en route",
				"Drop at Rishikesh or Dehradun"
			], "170 km", "—", "Breakfast, lunch", img$4("safari"), "300 m")
		],
		inclusions: [
			"Five nights in lodges and trekker guesthouses",
			"Daily breakfast and dinner; four packed or local lunches",
			"Private vehicle with hill driver",
			"Local naturalist and trek guide",
			"Valley of Flowers entry permits",
			"One shared jeep safari in Rajaji Tiger Reserve"
		],
		exclusions: [
			"Travel to and from Dehradun",
			"Pony, porter or helicopter charges on the trek",
			"Travel insurance",
			"Personal expenses and tips",
			"Anything not listed in inclusions"
		],
		accommodation: "Two nights at a riverside lodge near Rishikesh, one night in a small hotel in Joshimath, two nights in a simple family guesthouse in Ghangaria and one night in a riverside guesthouse at Rudraprayag. Rooms are twin or double sharing.",
		requirements: [
			"Moderate fitness for a 9 km uphill trek and a full day on foot",
			"Trekking shoes with good grip are essential",
			"Carry rainwear, warm layers and personal medication",
			"The valley is seasonal and weather-dependent; the guide may change the order of days"
		],
		gallery: [
			img$4("uttarakhand"),
			img$4("trek"),
			img$4("village"),
			img$4("safari")
		],
		departures: [
			{
				date: "2027-05-22",
				totalSeats: 12,
				seatsLeft: 9,
				status: "available"
			},
			{
				date: "2027-06-26",
				totalSeats: 12,
				seatsLeft: 5,
				status: "filling-fast"
			},
			{
				date: "2027-09-11",
				totalSeats: 12,
				seatsLeft: 8,
				status: "available"
			},
			{
				date: "2027-10-02",
				totalSeats: 12,
				seatsLeft: 11,
				status: "available"
			}
		]
	},
	{
		slug: "sikkim-quiet-monasteries",
		title: "Sikkim: Quiet Monasteries & High Lakes",
		destinationSlugs: ["sikkim"],
		destinationLabel: "Sikkim",
		days: 6,
		nights: 5,
		price: 49500,
		groupMax: 10,
		category: "Cultural experiences",
		difficulty: "Easy",
		popularity: 83,
		months: [
			"Mar",
			"Apr",
			"May",
			"Oct",
			"Nov",
			"Dec"
		],
		summary: "Monastery mornings, the blue water of Tsomgo Lake and old Silk Road villages between Gangtok and Pelling.",
		overview: "Sikkim is small enough to see properly in six days and varied enough to feel much longer. We begin in Gangtok with a morning at Rumtek Monastery, make the high drive to Tsomgo Lake, then move west to Pelling for slow village walks and wide views of Kanchenjunga. The pace is easy, with one long mountain drive.",
		highlights: [
			"Morning prayers at Rumtek Monastery",
			"Tsomgo Lake at 3,780 metres, early before the clouds",
			"Buddha Park at Ravangla with Kanchenjunga views",
			"A village walk and home-cooked lunch near Pelling",
			"Sunrise over the Kanchenjunga range from your hotel"
		],
		itinerary: [
			d$2(1, "Arrive in Gangtok", "Bagdogra / Pakyong · Gangtok", "Meet at Bagdogra or Pakyong and drive up to Gangtok along the Teesta river. The evening is free on MG Marg.", ["Scenic drive to Gangtok", "Evening orientation walk"], "125 km", "Boutique hotel in Gangtok", "Dinner", img$4("sikkim"), "1,650 m"),
			d$2(2, "Rumtek and the old capital", "Gangtok · Rumtek · Gangtok", "A morning at Rumtek Monastery, followed by the Institute of Tibetology and a short walk through the old capital.", [
				"Rumtek Monastery",
				"Namgyal Institute of Tibetology",
				"Free afternoon"
			], "45 km", "Boutique hotel in Gangtok", "Breakfast", img$4("spiti"), "1,650 m"),
			d$2(3, "Tsomgo Lake and Baba Mandir", "Gangtok · Tsomgo · Gangtok", "Leave early for Tsomgo Lake, stopping at viewpoints on the way. Return to Gangtok by early afternoon.", [
				"Tsomgo Lake",
				"Baba Mandir",
				"Optional yak ride (at own cost)"
			], "85 km", "Boutique hotel in Gangtok", "Breakfast, lunch", img$4("sikkim"), "3,780 m"),
			d$2(4, "West to Ravangla and Pelling", "Gangtok · Ravangla · Pelling", "Drive across to West Sikkim, stopping at Buddha Park in Ravangla for lunch and a walk, then continue to Pelling.", [
				"Buddha Park, Ravangla",
				"Tea stop in a hill village",
				"Sunset at Pelling"
			], "130 km", "Mountain-view hotel in Pelling", "Breakfast, dinner", img$4("village"), "2,150 m"),
			d$2(5, "Pelling’s monasteries and villages", "Pelling · Yuksom · Khecheopalri", "Visit Khecheopalri Lake and Pemayangtse Monastery, then spend the afternoon in a village with a local family.", [
				"Khecheopalri Lake",
				"Pemayangtse Monastery",
				"Village walk and home-cooked lunch"
			], "65 km", "Mountain-view hotel in Pelling", "Breakfast, lunch, dinner", img$4("uttarakhand"), "2,080 m"),
			d$2(6, "Down to the plains", "Pelling · Bagdogra / Pakyong", "An early start for the drive down to Bagdogra or Pakyong for your onward flight or train.", ["Drive to Bagdogra or Pakyong", "Airport or station drop"], "140 km", "—", "Breakfast", img$4("sikkim"), "150 m")
		],
		inclusions: [
			"Five nights in boutique hotels and a mountain-view hotel",
			"Daily breakfast, three lunches and four dinners",
			"Private vehicle with driver throughout",
			"Local English-speaking guide",
			"Tsomgo Lake permits",
			"All transfers from Bagdogra or Pakyong"
		],
		exclusions: [
			"Flights to and from Bagdogra or Pakyong",
			"Yak rides and optional activities",
			"Travel insurance",
			"Personal expenses and tips"
		],
		accommodation: "Three nights in a boutique hotel in Gangtok and two nights in a mountain-view hotel in Pelling. All rooms are twin or double sharing with private bathrooms and hot water.",
		requirements: [
			"Easy fitness; some monastery and village walks are on uneven steps",
			"Carry a valid government photo ID for the Tsomgo Lake permit",
			"Pack warm layers, rainwear and comfortable walking shoes",
			"Roads are winding; motion sickness medication may help"
		],
		gallery: [
			img$4("sikkim"),
			img$4("spiti"),
			img$4("village"),
			img$4("uttarakhand")
		],
		departures: [
			{
				date: "2027-03-13",
				totalSeats: 10,
				seatsLeft: 8,
				status: "available"
			},
			{
				date: "2027-04-17",
				totalSeats: 10,
				seatsLeft: 4,
				status: "filling-fast"
			},
			{
				date: "2027-05-15",
				totalSeats: 10,
				seatsLeft: 7,
				status: "available"
			},
			{
				date: "2027-10-16",
				totalSeats: 10,
				seatsLeft: 9,
				status: "available"
			},
			{
				date: "2027-11-13",
				totalSeats: 10,
				seatsLeft: 0,
				status: "waitlist"
			},
			{
				date: "2027-12-11",
				totalSeats: 10,
				seatsLeft: 8,
				status: "available"
			}
		]
	}
];
// src/data/tours-heritage.ts
var img$3 = (name) => `/images/${name}.webp`;
var d$1 = (day, title, destination, body, activities, distance, stay, meals, image, elevation) => ({
	day,
	title,
	destination,
	body,
	activities,
	distance,
	stay,
	meals,
	image,
	elevation
});
var HERITAGE_TOURS = [
	{
		slug: "rajasthan-forts-desert",
		title: "Rajasthan: Forts, Havelis & Desert Nights",
		destinationSlugs: ["rajasthan"],
		destinationLabel: "Rajasthan",
		days: 9,
		nights: 8,
		price: 68500,
		groupMax: 12,
		category: "Heritage",
		difficulty: "Moderate",
		popularity: 96,
		months: [
			"Oct",
			"Nov",
			"Dec",
			"Feb",
			"Mar"
		],
		badge: "Most requested",
		summary: "Jaipur, Jodhpur, Jaisalmer and Udaipur — four cities, one desert camp and a string of extraordinary havelis.",
		overview: "Rajasthan is best seen slowly, with time for the details: a painted ceiling in Jaipur, a blue doorway in Jodhpur, the evening light on Jaisalmer’s fort walls. This route links the classic cities with small heritage stays and two nights in the Thar, so the desert is not just a day trip.",
		highlights: [
			"Amber Fort before the day crowds arrive",
			"Mehrangarh Fort and a walk through Jodhpur’s blue lanes",
			"Sunset from a jeep among the Sam Sand Dunes",
			"A night in a desert camp with Rajasthani folk music",
			"Ranakpur’s marble Jain temple on the drive to Udaipur"
		],
		itinerary: [
			d$1(1, "Arrive in the Pink City", "Jaipur", "Arrive in Jaipur and settle into a family-run haveli. The evening is kept free, with an optional walk to a nearby stepwell.", ["Airport transfer", "Evening at leisure"], "12 km", "Heritage haveli in Jaipur", "Dinner", img$3("rajasthan"), "430 m"),
			d$1(2, "Amber, Jaipur and the observatory", "Jaipur · Amber", "Climb to Amber Fort in the early morning. After lunch, see the City Palace, Jantar Mantar and the honeycomb facade of Hawa Mahal.", [
				"Amber Fort",
				"City Palace",
				"Jantar Mantar",
				"Hawa Mahal photo stop"
			], "45 km", "Heritage haveli in Jaipur", "Breakfast, lunch", img$3("rajasthan"), "430 m"),
			d$1(3, "Jaipur to Jodhpur", "Jaipur · Ajmer · Jodhpur", "A morning drive to Jodhpur with a stop at the Dargah in Ajmer. Arrive in the blue city by late afternoon.", [
				"Scenic drive",
				"Ajmer Dargah visit",
				"Sunset from a rooftop"
			], "340 km", "Boutique haveli in Jodhpur", "Breakfast, dinner", img$3("desert"), "230 m"),
			d$1(4, "The blue city below Mehrangarh", "Jodhpur", "Spend the morning inside Mehrangarh Fort, then walk down through the blue lanes of Navchokiya with a local guide.", [
				"Mehrangarh Fort",
				"Blue city walking tour",
				"Free afternoon"
			], "20 km", "Boutique haveli in Jodhpur", "Breakfast, lunch", img$3("rajasthan"), "230 m"),
			d$1(5, "Across the Thar to Jaisalmer", "Jodhpur · Jaisalmer", "Drive west across the desert, stopping for tea and a simple lunch on the way. Arrive at Jaisalmer’s golden fort in the evening.", ["Drive to Jaisalmer", "Evening at Gadisar Lake"], "285 km", "Haveli inside Jaisalmer", "Breakfast, lunch, dinner", img$3("desert"), "225 m"),
			d$1(6, "Jaisalmer’s golden lanes", "Jaisalmer", "Explore the living fort, its Jain temples and the intricately carved Patwon Ki Haveli. The afternoon is free for rooftop cafés and craft shops.", [
				"Jaisalmer Fort",
				"Patwon Ki Haveli",
				"Jain temples",
				"Free time"
			], "15 km", "Haveli inside Jaisalmer", "Breakfast, lunch", img$3("rajasthan"), "225 m"),
			d$1(7, "Into the dunes at Sam", "Jaisalmer · Sam Sand Dunes", "A slow morning, then drive to the dunes for a jeep ride and sunset. Dinner and folk music at a small desert camp.", [
				"Jeep ride to the dunes",
				"Camel ride",
				"Desert camp dinner and folk music"
			], "45 km", "Luxury desert camp near Sam", "Breakfast, lunch, dinner", img$3("desert"), "250 m"),
			d$1(8, "Ranakpur and Udaipur", "Jaisalmer · Ranakpur · Udaipur", "A long but rewarding drive south, breaking at the marble Jain temple of Ranakpur. Arrive in Udaipur for sunset by Lake Pichola.", [
				"Ranakpur Jain Temple",
				"Lake Pichola sunset",
				"Rooftop dinner"
			], "490 km", "Lake-view haveli in Udaipur", "Breakfast, lunch, dinner", img$3("village"), "580 m"),
			d$1(9, "Udaipur, unhurried", "Udaipur", "Visit the City Palace in the morning and take a short walk through the old ghats before your airport or station transfer.", [
				"City Palace",
				"Old city walk",
				"Airport or station transfer"
			], "15 km", "—", "Breakfast", img$3("rajasthan"), "580 m")
		],
		inclusions: [
			"Eight nights in heritage havelis, a boutique hotel and a desert camp",
			"Daily breakfast, seven lunches and six dinners",
			"Private air-conditioned car with driver throughout",
			"Local English-speaking guide in each city",
			"Monument entry fees for listed sites",
			"One camel ride and jeep transfer at Sam Sand Dunes"
		],
		exclusions: [
			"Flights or trains to Jaipur and from Udaipur",
			"Camera or video fees at monuments",
			"Travel insurance",
			"Personal shopping and tips",
			"Any meal not listed"
		],
		accommodation: "Seven nights in carefully chosen heritage havelis and boutique hotels, and one night in a comfortable desert camp near Sam Sand Dunes. Rooms are twin or double sharing with private bathrooms; the camp has running water and electricity.",
		requirements: [
			"Moderate walking fitness for forts, palaces and old-city lanes",
			"Carry a valid government photo ID for hotel check-in",
			"Dress modestly for temples and dargahs",
			"Sunscreen and a hat are essential from October to March"
		],
		gallery: [
			img$3("rajasthan"),
			img$3("desert"),
			img$3("food"),
			img$3("safari")
		],
		departures: [
			{
				date: "2027-02-13",
				totalSeats: 12,
				seatsLeft: 7,
				status: "available"
			},
			{
				date: "2027-03-13",
				totalSeats: 12,
				seatsLeft: 4,
				status: "filling-fast"
			},
			{
				date: "2027-10-16",
				totalSeats: 12,
				seatsLeft: 9,
				status: "available"
			},
			{
				date: "2027-11-13",
				totalSeats: 12,
				seatsLeft: 6,
				status: "available"
			},
			{
				date: "2027-12-11",
				totalSeats: 12,
				seatsLeft: 0,
				status: "waitlist"
			}
		]
	},
	{
		slug: "karnataka-hampi-deccan",
		title: "Hampi & the Deccan Stone Trail",
		destinationSlugs: ["karnataka"],
		destinationLabel: "Karnataka",
		days: 6,
		nights: 5,
		price: 44500,
		groupMax: 12,
		category: "Heritage",
		difficulty: "Easy",
		popularity: 84,
		months: [
			"Jan",
			"Feb",
			"Mar",
			"Oct",
			"Nov",
			"Dec"
		],
		summary: "Boulder hills, temple ruins, palace courtyards and a working coffee estate — Karnataka at its most layered.",
		overview: "Start among the granite boulders and ruined temples of Hampi, then travel south to Mysuru and the coffee hills of Coorg. The days are full but never rushed: sunrise walks, long lunches, a palace at dusk and two nights in the green.",
		highlights: [
			"Sunrise from Matanga Hill over the Hampi ruins",
			"A guided walk through the Vittala Temple and royal enclosure",
			"Mysore Palace at dusk and Devaraja Market in the morning",
			"Two nights on a working coffee estate in Coorg",
			"A plantation walk and coffee tasting with the estate family"
		],
		itinerary: [
			d$1(1, "Arrive in Hampi", "Bengaluru · Hospet · Hampi", "Fly into Bengaluru and transfer to the train or drive to Hospet, then continue to Hampi. Settle into a riverside guesthouse for a quiet evening.", ["Transfer to Hampi", "Sunset by the Tungabhadra river"], "350 km", "Riverside boutique stay in Hampi", "Dinner", img$3("karnataka"), "470 m"),
			d$1(2, "Hampi at first light", "Hampi", "Climb Matanga Hill before dawn, then explore the Vittala Temple, Lotus Mahal and Elephant Stables with a local historian.", [
				"Sunrise from Matanga Hill",
				"Vittala Temple and Stone Chariot",
				"Royal enclosure",
				"Free afternoon"
			], "25 km", "Riverside boutique stay in Hampi", "Breakfast, lunch", img$3("karnataka"), "470 m"),
			d$1(3, "Across the Deccan to Mysuru", "Hampi · Chitradurga · Mysuru", "Drive south with a stop at the hill fort of Chitradurga. Arrive in Mysuru in the evening and see the palace lit up after dark.", ["Chitradurga Fort", "Mysore Palace illumination"], "420 km", "Heritage hotel in Mysuru", "Breakfast, lunch", img$3("village"), "760 m"),
			d$1(4, "Mysuru mornings", "Mysuru · Coorg", "Explore Devaraja Market and the old streets early, then drive into the coffee hills of Coorg after lunch.", [
				"Devaraja Market walk",
				"Mysore Palace (optional)",
				"Drive to Coorg"
			], "125 km", "Working coffee estate stay in Coorg", "Breakfast, dinner", img$3("food"), "1,150 m"),
			d$1(5, "Life on a coffee estate", "Coorg", "Walk through the shade-grown coffee with the estate family, learn how the beans are processed and taste the results. The afternoon is free.", [
				"Coffee plantation walk",
				"Coffee tasting",
				"Optional short village walk"
			], "20 km", "Working coffee estate stay in Coorg", "Breakfast, lunch, dinner", img$3("tea"), "1,150 m"),
			d$1(6, "Back to Bengaluru", "Coorg · Bengaluru", "A slow breakfast, then drive down from the hills to Bengaluru for your onward flight or train.", ["Drive to Bengaluru", "Airport or station drop"], "270 km", "—", "Breakfast", img$3("tea"), "920 m")
		],
		inclusions: [
			"Five nights in a riverside stay, heritage hotel and coffee estate",
			"Daily breakfast, four lunches and four dinners",
			"Private air-conditioned car with driver",
			"Local guides in Hampi and Mysuru",
			"Monument entry fees for listed sites",
			"Coffee plantation walk and tasting"
		],
		exclusions: [
			"Flights or trains to Bengaluru",
			"Mysore Palace entry on the optional visit",
			"Travel insurance",
			"Personal expenses and tips"
		],
		accommodation: "Two nights in a riverside boutique stay in Hampi, one night in a heritage hotel in Mysuru and two nights on a working coffee estate in Coorg. All rooms are twin or double sharing with private bathrooms.",
		requirements: [
			"Easy fitness; some temple ruins require walking over uneven stone",
			"Carry a valid government photo ID",
			"Pack walking shoes, a hat and a light rain layer",
			"The drive from Hampi to Mysuru is long; motion sickness medication may help"
		],
		gallery: [
			img$3("karnataka"),
			img$3("tea"),
			img$3("food"),
			img$3("safari")
		],
		departures: [
			{
				date: "2027-01-16",
				totalSeats: 12,
				seatsLeft: 9,
				status: "available"
			},
			{
				date: "2027-02-20",
				totalSeats: 12,
				seatsLeft: 4,
				status: "filling-fast"
			},
			{
				date: "2027-10-23",
				totalSeats: 12,
				seatsLeft: 8,
				status: "available"
			},
			{
				date: "2027-11-20",
				totalSeats: 12,
				seatsLeft: 10,
				status: "available"
			},
			{
				date: "2027-12-18",
				totalSeats: 12,
				seatsLeft: 0,
				status: "waitlist"
			}
		]
	},
	{
		slug: "meghalaya-living-roots",
		title: "Meghalaya: Living Roots & Waterfalls",
		destinationSlugs: ["meghalaya"],
		destinationLabel: "Meghalaya",
		days: 6,
		nights: 5,
		price: 51500,
		groupMax: 10,
		category: "Cultural experiences",
		difficulty: "Moderate",
		popularity: 89,
		months: [
			"Oct",
			"Nov",
			"Dec",
			"Jan",
			"Feb",
			"Mar"
		],
		summary: "Root bridges, cloud forests and clear rivers in the Khasi and Jaintia hills, with village stays and walks led by local hosts.",
		overview: "Meghalaya is a place to walk. We base ourselves in Shillong and Sohra, spend a day on the trail to Nongriat’s double-decker living root bridge, and slow down in villages where the forest is both pharmacy and pantry. One long descent and climb makes this a moderate trip.",
		highlights: [
			"The double-decker living root bridge at Nongriat",
			"Nohkalikai Falls and the waterfalls around Sohra",
			"A walk through Mawphlang Sacred Grove with a Khasi guide",
			"A boat ride on the clear Umngot river at Dawki",
			"Two nights in a village guesthouse near Sohra"
		],
		itinerary: [
			d$1(1, "Guwahati to the hills", "Guwahati · Shillong", "Arrive in Guwahati and drive up to Shillong. The evening is free for a walk around Police Bazaar and a first taste of Khasi food.", [
				"Airport pickup",
				"Drive to Shillong",
				"Evening orientation walk"
			], "100 km", "Boutique guesthouse in Shillong", "Dinner", img$3("meghalaya"), "1,496 m"),
			d$1(2, "Shillong to Sohra", "Shillong · Nohkalikai · Sohra", "Drive to Sohra with stops at the Shillong viewpoint and Nohkalikai Falls. Settle into a village guesthouse and walk to a nearby sunset point.", [
				"Umiam Lake viewpoint",
				"Nohkalikai Falls",
				"Village walk in Sohra"
			], "65 km", "Village guesthouse near Sohra", "Breakfast, lunch, dinner", img$3("meghalaya"), "1,430 m"),
			d$1(3, "The trail to Nongriat", "Sohra · Nongriat · Sohra", "Walk down through forest and across suspension bridges to the double-decker root bridge. The climb back is steep; take it slowly and carry water.", [
				"Trek to Nongriat (approx. 3,000 steps down and up)",
				"Double-decker living root bridge",
				"Picnic lunch by the pool"
			], "10 km trek", "Village guesthouse near Sohra", "Breakfast, lunch, dinner", img$3("meghalaya"), "1,000 m"),
			d$1(4, "Sacred forest and the plateau", "Sohra · Mawphlang · Shillong", "Visit Mawphlang Sacred Grove with a local custodian, then continue to Shillong for the night.", [
				"Mawphlang Sacred Grove",
				"Drive across the East Khasi Hills",
				"Free evening in Shillong"
			], "110 km", "Boutique guesthouse in Shillong", "Breakfast, lunch", img$3("village"), "1,496 m"),
			d$1(5, "Dawki and the Umngot river", "Shillong · Dawki · Shillong", "Drive down to the Bangladesh border for a boat ride on the famously clear Umngot river, then return to Shillong in the evening.", [
				"Boat ride on the Umngot river",
				"Lunch by the river",
				"Drive back to Shillong"
			], "160 km", "Boutique guesthouse in Shillong", "Breakfast, lunch", img$3("meghalaya"), "1,496 m"),
			d$1(6, "Down to Guwahati", "Shillong · Guwahati", "Leave after breakfast for Guwahati and your onward flight or train.", ["Drive to Guwahati", "Airport or station drop"], "100 km", "—", "Breakfast", img$3("village"), "55 m")
		],
		inclusions: [
			"Five nights in boutique guesthouses and a village stay",
			"Daily breakfast, four lunches and four dinners",
			"Private vehicle with driver throughout",
			"Local Khasi guide for walks and village visits",
			"Forest and sacred grove entry contributions",
			"Umngot river boat ride"
		],
		exclusions: [
			"Flights to and from Guwahati",
			"Travel insurance",
			"Personal expenses and tips",
			"Optional activities not listed"
		],
		accommodation: "Three nights in a boutique guesthouse in Shillong and two nights in a family-run village guesthouse near Sohra. Rooms are twin or double sharing; the village guesthouse is simple but clean, with private or shared bathrooms depending on availability.",
		requirements: [
			"Moderate fitness for a steep 10 km forest trek with many steps",
			"Good walking shoes with grip are essential",
			"Carry a rain layer, insect repellent and a refillable water bottle",
			"The Dawki road can be slow; patience is part of the day"
		],
		gallery: [
			img$3("meghalaya"),
			img$3("village"),
			img$3("tea"),
			img$3("food")
		],
		departures: [
			{
				date: "2027-02-06",
				totalSeats: 10,
				seatsLeft: 8,
				status: "available"
			},
			{
				date: "2027-03-06",
				totalSeats: 10,
				seatsLeft: 3,
				status: "filling-fast"
			},
			{
				date: "2027-10-09",
				totalSeats: 10,
				seatsLeft: 7,
				status: "available"
			},
			{
				date: "2027-11-06",
				totalSeats: 10,
				seatsLeft: 9,
				status: "available"
			},
			{
				date: "2027-12-04",
				totalSeats: 10,
				seatsLeft: 0,
				status: "waitlist"
			}
		]
	},
	{
		slug: "kashi-ganga-ghats",
		title: "Kashi: Ganga, Ghats & the Inner Circle",
		destinationSlugs: ["varanasi"],
		destinationLabel: "Varanasi",
		days: 5,
		nights: 4,
		price: 36500,
		groupMax: 12,
		category: "Spiritual journeys",
		difficulty: "Easy",
		popularity: 92,
		months: [
			"Jan",
			"Feb",
			"Mar",
			"Oct",
			"Nov",
			"Dec"
		],
		summary: "Dawn boats, old-city food walks, silk weaving and time on the ghats — Varanasi with a local host and space to take it in.",
		overview: "Varanasi can overwhelm or enchant, often in the same hour. This short journey is built around the river’s rhythm: early boats, quiet afternoons, evening light on the ghats. A local host helps you understand what you are seeing without turning the city into a spectacle.",
		highlights: [
			"A private sunrise boat ride along the ghats",
			"Guided walk through the old city’s lanes and spice markets",
			"A silk weaving workshop in a family home",
			"Sarnath’s stupa and archaeological museum",
			"An evening on the ghats with a local host"
		],
		itinerary: [
			d$1(1, "Arrive in Kashi", "Varanasi", "Arrive at your hotel near the river and take the evening slowly. After dark, walk to a quiet ghat with your host for an introduction to the city.", ["Airport or station transfer", "Evening ghat walk"], "20 km", "Boutique hotel in Varanasi", "Dinner", img$3("varanasi"), "80 m"),
			d$1(2, "Dawn on the Ganga", "Varanasi", "Take a private boat before sunrise, then walk the lanes behind Dashashwamedh Ghat as the city wakes. The afternoon is free.", [
				"Sunrise boat ride",
				"Guided old-city walk",
				"Free afternoon"
			], "15 km", "Boutique hotel in Varanasi", "Breakfast, lunch", img$3("varanasi"), "80 m"),
			d$1(3, "Sarnath and silk", "Varanasi · Sarnath", "Drive to Sarnath in the morning for the Dhamek Stupa and museum. In the afternoon, visit a family of silk weavers and see a loom in action.", ["Sarnath stupa and museum", "Silk weaving workshop"], "35 km", "Boutique hotel in Varanasi", "Breakfast, lunch", img$3("food"), "80 m"),
			d$1(4, "Flavours and the evening aarti", "Varanasi", "A relaxed morning, then a street-food walk through the old city in the late afternoon. Finish with the Ganga aarti, watched from a comfortable boat or quieter steps.", ["Old-city food walk", "Ganga aarti from the river"], "10 km", "Boutique hotel in Varanasi", "Breakfast, dinner", img$3("varanasi"), "80 m"),
			d$1(5, "Departure", "Varanasi", "A slow breakfast and transfer to the airport or railway station.", ["Airport or station transfer"], "20 km", "—", "Breakfast", img$3("varanasi"), "80 m")
		],
		inclusions: [
			"Four nights in a boutique hotel near the river",
			"Daily breakfast, three lunches and three dinners",
			"Private air-conditioned car for transfers and Sarnath",
			"Local English-speaking host throughout",
			"Private sunrise boat ride",
			"Old-city food walk and silk workshop visit"
		],
		exclusions: [
			"Flights or trains to and from Varanasi",
			"Any personal offerings or temple donations",
			"Travel insurance",
			"Personal expenses and tips"
		],
		accommodation: "Four nights in a small boutique hotel within walking distance of the ghats. Rooms are twin or double sharing with private bathrooms and air conditioning.",
		requirements: [
			"Easy fitness; old-city lanes are narrow and uneven",
			"Carry a valid government photo ID for hotel check-in",
			"Dress modestly and remove shoes where required",
			"Be respectful when photographing rituals and bathers"
		],
		gallery: [
			img$3("varanasi"),
			img$3("food"),
			img$3("varanasi")
		],
		departures: [
			{
				date: "2027-02-20",
				totalSeats: 12,
				seatsLeft: 9,
				status: "available"
			},
			{
				date: "2027-03-20",
				totalSeats: 12,
				seatsLeft: 5,
				status: "filling-fast"
			},
			{
				date: "2027-10-16",
				totalSeats: 12,
				seatsLeft: 10,
				status: "available"
			},
			{
				date: "2027-11-13",
				totalSeats: 12,
				seatsLeft: 7,
				status: "available"
			},
			{
				date: "2027-12-11",
				totalSeats: 12,
				seatsLeft: 0,
				status: "waitlist"
			}
		]
	}
];
// src/data/tours-leisure.ts
var img$2 = (name) => `/images/${name}.webp`;
var d = (day, title, destination, body, activities, distance, stay, meals, image, elevation) => ({
	day,
	title,
	destination,
	body,
	activities,
	distance,
	stay,
	meals,
	image,
	elevation
});
var LEISURE_TOURS = [
	{
		slug: "kerala-backwaters-kitchens",
		title: "Kerala: Backwaters, Kitchens & Tea Hills",
		destinationSlugs: ["kerala"],
		destinationLabel: "Kerala",
		days: 7,
		nights: 6,
		price: 58900,
		groupMax: 10,
		category: "Cultural experiences",
		difficulty: "Easy",
		popularity: 95,
		months: [
			"Feb",
			"Mar",
			"Sep",
			"Oct",
			"Nov"
		],
		summary: "Cook in Fort Kochi, walk the tea rows of Munnar, taste pepper in Thekkady and sleep on a houseboat in the Alappuzha backwaters.",
		overview: "This is Kerala through its kitchens and gardens. We begin among the spice godowns and art cafés of Fort Kochi, climb into the tea hills of Munnar, then slow right down on a private houseboat. There is a cooking session, a spice plantation walk and plenty of time to simply eat and watch the rain.",
		highlights: [
			"A hands-on Kerala cooking session in a Fort Kochi home",
			"Tea estate walk in Munnar at first light",
			"Spice garden visit and a Kathakali performance in Thekkady",
			"One night on a private houseboat at Alappuzha",
			"Sunrise on the backwaters from your deck"
		],
		itinerary: [
			d(1, "Arrive in Fort Kochi", "Kochi", "Arrive in Kochi and settle into a restored heritage house in Fort Kochi. Take an evening walk past the Chinese fishing nets and St Francis Church.", [
				"Airport pickup",
				"Fort Kochi orientation walk",
				"Sunset at the fishing nets"
			], "40 km", "Heritage guesthouse in Fort Kochi", "Dinner", img$2("kerala"), "5 m"),
			d(2, "Spice, art and a Kerala kitchen", "Kochi", "Visit the spice market and a small gallery in the morning. In the afternoon, cook a Kerala lunch with a local home cook, then eat together.", [
				"Spice market walk",
				"Gallery visit",
				"Hands-on cooking session and lunch"
			], "15 km", "Heritage guesthouse in Fort Kochi", "Breakfast, lunch", img$2("food"), "5 m"),
			d(3, "Up to the tea hills", "Kochi · Munnar", "Drive east through rubber plantations and waterfalls to Munnar. The afternoon is free to walk around the tea town or rest.", [
				"Scenic drive to Munnar",
				"Waterfall stops",
				"Free evening"
			], "130 km", "Tea-estate bungalow in Munnar", "Breakfast, dinner", img$2("tea"), "1,600 m"),
			d(4, "Munnar’s tea country", "Munnar", "Walk between the tea rows early, visit a small working estate and a tea factory, then spend the afternoon at leisure.", [
				"Tea estate walk",
				"Tea factory visit",
				"Free afternoon"
			], "40 km", "Tea-estate bungalow in Munnar", "Breakfast, lunch, dinner", img$2("tea"), "1,600 m"),
			d(5, "Pepper country and a night of theatre", "Munnar · Thekkady", "Drive down to Thekkady through cardamom hills. Visit a spice garden, then watch a Kathakali performance and its elaborate make-up ritual.", [
				"Spice plantation walk",
				"Kathakali performance with make-up demonstration",
				"Free evening by the lake"
			], "95 km", "Eco-lodge near Periyar", "Breakfast, lunch", img$2("village"), "900 m"),
			d(6, "The backwaters by houseboat", "Thekkady · Alappuzha", "Drive to Alappuzha and board a private houseboat for the night. Lunch, dinner and breakfast are cooked on board as you drift through village canals.", [
				"Board private houseboat",
				"Backwater cruise",
				"Sunset on the upper deck"
			], "140 km", "Private houseboat, Alappuzha", "Breakfast, lunch, dinner", img$2("houseboat"), "2 m"),
			d(7, "Morning on the canal", "Alappuzha · Kochi", "Wake to the sounds of the canal bank, then disembark after breakfast and drive to Kochi for your onward flight.", ["Houseboat breakfast", "Drive to Kochi airport"], "55 km", "—", "Breakfast", img$2("kerala"), "5 m")
		],
		inclusions: [
			"Six nights in heritage houses, a tea bungalow, an eco-lodge and a private houseboat",
			"Daily breakfast, five lunches and four dinners",
			"Private air-conditioned car with driver throughout",
			"Local English-speaking guide",
			"Cooking session, spice garden visit and Kathakali tickets",
			"All houseboat meals and permits"
		],
		exclusions: [
			"Flights to and from Kochi",
			"Travel insurance",
			"Personal expenses and tips",
			"Optional activities not listed"
		],
		accommodation: "Two nights in a heritage guesthouse in Fort Kochi, two nights in a tea-estate bungalow in Munnar, one night in an eco-lodge near Periyar and one night on a private houseboat at Alappuzha. Rooms are twin or double sharing; the houseboat has private cabins with attached bathrooms.",
		requirements: [
			"Easy fitness; tea estate walks are gentle but can be slippery after rain",
			"Carry a light rain layer and mosquito repellent",
			"Thekkady and Munnar can be cool at night; bring one warm layer",
			"Houseboat cruising is subject to local authority timings"
		],
		gallery: [
			img$2("kerala"),
			img$2("houseboat"),
			img$2("tea"),
			img$2("food")
		],
		departures: [
			{
				date: "2027-02-13",
				totalSeats: 10,
				seatsLeft: 8,
				status: "available"
			},
			{
				date: "2027-03-13",
				totalSeats: 10,
				seatsLeft: 4,
				status: "filling-fast"
			},
			{
				date: "2027-09-11",
				totalSeats: 10,
				seatsLeft: 0,
				status: "waitlist"
			},
			{
				date: "2027-10-09",
				totalSeats: 10,
				seatsLeft: 7,
				status: "available"
			},
			{
				date: "2027-11-13",
				totalSeats: 10,
				seatsLeft: 9,
				status: "available"
			}
		]
	},
	{
		slug: "wild-maharashtra-tadoba-sahyadri",
		title: "Wild Maharashtra: Tadoba & the Sahyadri",
		destinationSlugs: ["maharashtra"],
		destinationLabel: "Maharashtra",
		days: 6,
		nights: 5,
		price: 52500,
		groupMax: 10,
		category: "Wildlife & nature",
		difficulty: "Moderate",
		popularity: 81,
		months: [
			"Nov",
			"Dec",
			"Jan",
			"Feb",
			"Mar",
			"Apr"
		],
		summary: "Three jeep safaris in Tadoba Tiger Reserve, followed by fort walks and cave temples in the misty Sahyadri hills.",
		overview: "Tadoba’s dry deciduous forest is one of central India’s best places to look for tiger, and we give it three safaris and two nights at a forest lodge. Then we fly west to Pune and slow down among the Sahyadri’s hill forts, Buddhist caves and strawberry farms. It is a journey of early alarms and very good evenings.",
		highlights: [
			"Three shared jeep safaris in Tadoba Tiger Reserve",
			"Two nights at a forest-edge lodge with naturalists",
			"A guided walk to a Sahyadri hill fort",
			"The rock-cut caves of Karla and Bhaja",
			"A slow lunch on a Lonavala farm"
		],
		itinerary: [
			d(1, "Arrive in tiger country", "Nagpur · Tadoba", "Land in Nagpur and drive to a forest lodge near Tadoba. Settle in, meet your naturalist and take an evening walk in the buffer area.", [
				"Airport pickup",
				"Drive to Tadoba",
				"Naturalist briefing and buffer walk"
			], "130 km", "Forest lodge near Tadoba", "Lunch, dinner", img$2("safari"), "250 m"),
			d(2, "Two safaris in Tadoba", "Tadoba", "A full day in the reserve with a morning and an afternoon jeep safari, separated by lunch and a rest at the lodge.", [
				"Morning jeep safari",
				"Afternoon jeep safari",
				"Evening wildlife talk"
			], "40 km", "Forest lodge near Tadoba", "Breakfast, lunch, dinner", img$2("safari"), "250 m"),
			d(3, "One more morning safari", "Tadoba", "Take a final morning safari, then rest through the afternoon. The evening is free at the lodge.", [
				"Morning jeep safari",
				"Free afternoon",
				"Campfire dinner (weather permitting)"
			], "35 km", "Forest lodge near Tadoba", "Breakfast, lunch, dinner", img$2("safari"), "250 m"),
			d(4, "From forest to the ghats", "Tadoba · Nagpur · Pune · Lonavala", "Drive to Nagpur for a short domestic flight to Pune, then continue by road into the Sahyadri hills to Lonavala.", [
				"Drive to Nagpur airport",
				"Domestic flight to Pune",
				"Drive to Lonavala"
			], "180 km + flight", "Boutique farm stay near Lonavala", "Breakfast, lunch", img$2("maharashtra"), "620 m"),
			d(5, "Forts and rock-cut caves", "Lonavala · Karla · Lohagad", "Walk to the Karla Caves in the morning, then take a guided walk up to Lohagad Fort for wide views across the Western Ghats.", [
				"Karla Caves",
				"Guided fort walk",
				"Free evening"
			], "40 km", "Boutique farm stay near Lonavala", "Breakfast, lunch, dinner", img$2("trek"), "1,033 m"),
			d(6, "Back to Pune", "Lonavala · Pune", "A slow breakfast, a short farm walk and a lunch stop before your transfer to Pune airport or railway station.", ["Farm walk", "Transfer to Pune"], "70 km", "—", "Breakfast, lunch", img$2("village"), "560 m")
		],
		inclusions: [
			"Five nights in a forest lodge and a Sahyadri farm stay",
			"Daily breakfast and dinner; five lunches",
			"All transfers and a private vehicle in Maharashtra",
			"Domestic flight from Nagpur to Pune",
			"Three shared jeep safaris in Tadoba with park fees",
			"Local naturalist and guide"
		],
		exclusions: [
			"Flights to Nagpur and from Pune",
			"Camera charges inside the reserve",
			"Travel insurance",
			"Personal expenses and tips",
			"Any safari extension"
		],
		accommodation: "Three nights at a comfortable forest lodge near Tadoba and two nights at a boutique farm stay near Lonavala. Rooms are twin or double sharing with private bathrooms and air conditioning.",
		requirements: [
			"Moderate fitness for fort walks and long safari days",
			"Safari vehicles are shared with other guests; early starts are essential",
			"Carry neutral-coloured clothing, a hat and binoculars for safaris",
			"Tiger sightings cannot be guaranteed"
		],
		gallery: [
			img$2("safari"),
			img$2("maharashtra"),
			img$2("trek"),
			img$2("food")
		],
		departures: [
			{
				date: "2027-02-06",
				totalSeats: 10,
				seatsLeft: 8,
				status: "available"
			},
			{
				date: "2027-03-06",
				totalSeats: 10,
				seatsLeft: 5,
				status: "filling-fast"
			},
			{
				date: "2027-04-10",
				totalSeats: 10,
				seatsLeft: 6,
				status: "available"
			},
			{
				date: "2027-11-20",
				totalSeats: 10,
				seatsLeft: 9,
				status: "available"
			},
			{
				date: "2027-12-18",
				totalSeats: 10,
				seatsLeft: 0,
				status: "waitlist"
			}
		]
	},
	{
		slug: "kerala-family-backwaters",
		title: "Kerala Family Backwater Trail",
		destinationSlugs: ["kerala"],
		destinationLabel: "Kerala",
		days: 7,
		nights: 7,
		price: 57500,
		groupMax: 16,
		category: "Family holidays",
		difficulty: "Easy",
		popularity: 87,
		months: [
			"Jan",
			"Feb",
			"Apr",
			"May",
			"Oct",
			"Dec"
		],
		badge: "Great for ages 6+",
		summary: "Tea hills, spice gardens, a houseboat and a palm-fringed beach — a gentle Kerala route with something for every age.",
		overview: "Built for families who want to travel without rushing. Drives are kept to a few hours, hotels have room to spread out and every stop has something hands-on: plucking tea leaves, spotting spices, steering a houseboat and hunting for shells on the beach. We finish with two nights by the sea so the trip ends slowly.",
		highlights: [
			"A private houseboat night with all meals cooked on board",
			"Tea-leaf picking and a picnic in Munnar",
			"A spice garden treasure trail for younger travellers",
			"Two nights at a family beach stay near Marari",
			"A kite-making session and coastal village walk"
		],
		itinerary: [
			d(1, "Arrive in Kochi", "Kochi", "Arrive in Kochi and check into a heritage hotel with a pool. The evening is free to watch the Chinese fishing nets and recover from the journey.", ["Airport pickup", "Evening at the fishing nets"], "40 km", "Heritage hotel with pool, Kochi", "Dinner", img$2("kerala"), "5 m"),
			d(2, "Fort Kochi for families", "Kochi", "A gentle morning walk through Fort Kochi, then an afternoon at leisure by the pool or in the art cafés.", [
				"Fort Kochi walk",
				"Chinese fishing nets",
				"Free pool afternoon"
			], "15 km", "Heritage hotel with pool, Kochi", "Breakfast", img$2("kerala"), "5 m"),
			d(3, "Tea country", "Kochi · Munnar", "Drive to Munnar with a lunch and play stop on the way. In the afternoon, visit a tea garden for a child-friendly leaf-picking session.", [
				"Scenic drive to Munnar",
				"Tea-leaf picking session",
				"Free evening"
			], "130 km", "Family resort in Munnar", "Breakfast, lunch, dinner", img$2("tea"), "1,600 m"),
			d(4, "Spices and a lake boat", "Munnar · Thekkady", "Drive to Thekkady and explore a spice garden with a treasure trail for younger travellers. Late afternoon, take a short boat ride on Periyar lake.", [
				"Spice garden trail",
				"Periyar lake boat ride",
				"Free evening"
			], "95 km", "Family eco-lodge near Periyar", "Breakfast, lunch, dinner", img$2("village"), "900 m"),
			d(5, "The houseboat night", "Thekkady · Alappuzha", "Drive to Alappuzha and board a private houseboat. Spend the afternoon on the deck, watching village life drift past.", [
				"Private houseboat cruise",
				"Deck games and sunset",
				"Dinner cooked on board"
			], "140 km", "Private houseboat, Alappuzha", "Breakfast, lunch, dinner", img$2("houseboat"), "2 m"),
			d(6, "The beach at Marari", "Alappuzha · Marari", "Leave the houseboat after breakfast and drive to Marari. The afternoon is free for the beach and the pool.", [
				"Drive to Marari",
				"Beach time",
				"Kite-making session"
			], "55 km", "Family beach stay in Marari", "Breakfast, dinner", img$2("goa"), "3 m"),
			d(7, "Coastal morning and farewell", "Marari · Kochi", "A slow breakfast and a coastal village walk before transferring to Kochi airport for your flight home.", ["Village walk", "Airport transfer"], "80 km", "—", "Breakfast", img$2("kerala"), "5 m")
		],
		inclusions: [
			"Seven nights in family-friendly hotels, a resort, eco-lodge, houseboat and beach stay",
			"Daily breakfast, four lunches and five dinners",
			"Private air-conditioned car with child seats on request",
			"Local English-speaking guide throughout",
			"All family activities listed in the itinerary",
			"Airport transfers in Kochi"
		],
		exclusions: [
			"Flights to and from Kochi",
			"Travel insurance",
			"Personal expenses and tips",
			"Optional activities and beach water sports"
		],
		accommodation: "Two nights in a heritage hotel with pool in Kochi, one night in a family resort in Munnar, one night in an eco-lodge near Periyar, one night on a private houseboat and two nights at a family beach stay in Marari. Family rooms and connecting rooms are available on request.",
		requirements: [
			"Easy fitness; suitable for children aged 6 and above",
			"Carry light rainwear and mosquito repellent",
			"Bring swimwear for the pool and beach",
			"Houseboat cabins have steep steps; young children must be supervised on deck"
		],
		gallery: [
			img$2("houseboat"),
			img$2("kerala"),
			img$2("tea"),
			img$2("food")
		],
		departures: [
			{
				date: "2027-01-23",
				totalSeats: 16,
				seatsLeft: 9,
				status: "available"
			},
			{
				date: "2027-02-20",
				totalSeats: 16,
				seatsLeft: 5,
				status: "filling-fast"
			},
			{
				date: "2027-04-10",
				totalSeats: 16,
				seatsLeft: 10,
				status: "available"
			},
			{
				date: "2027-05-15",
				totalSeats: 16,
				seatsLeft: 0,
				status: "waitlist"
			},
			{
				date: "2027-10-02",
				totalSeats: 16,
				seatsLeft: 11,
				status: "available"
			},
			{
				date: "2027-12-18",
				totalSeats: 16,
				seatsLeft: 7,
				status: "available"
			}
		]
	},
	{
		slug: "goa-long-weekend",
		title: "Goa: A Long Weekend by the Arabian Sea",
		destinationSlugs: ["goa"],
		destinationLabel: "Goa",
		days: 4,
		nights: 3,
		price: 27900,
		groupMax: 12,
		category: "Weekend getaways",
		difficulty: "Easy",
		popularity: 85,
		months: [
			"Nov",
			"Dec",
			"Jan",
			"Feb",
			"Mar"
		],
		summary: "Tiled lanes, a Goan kitchen, quiet south-coast beaches and long lunches — a four-day reset that feels twice as long.",
		overview: "This is Goa with the volume turned down. We stay in the quieter south, spend a morning in Panaji’s Fontainhas quarter, cook a Goan lunch with a home cook and leave plenty of space for the beach. It works as a long weekend from almost anywhere in India.",
		highlights: [
			"A morning walk through Fontainhas’ tiled lanes",
			"A hands-on Goan cooking session and long lunch",
			"Two nights near quiet Palolem beach",
			"Sunset from a south-coast headland",
			"Free time for kayaking, yoga or doing nothing"
		],
		itinerary: [
			d(1, "Arrive and slow down", "Goa", "Arrive at Mopa or Dabolim and transfer to a small hotel near Palolem. The rest of the day is free for the beach.", ["Airport pickup", "Evening beach walk"], "60 km", "Boutique hotel near Palolem", "Dinner", img$2("goa"), "5 m"),
			d(2, "Panaji and a Goan kitchen", "Palolem · Panaji · Palolem", "Drive to Panaji for a morning walk through Fontainhas, then cook lunch with a home cook in a nearby village. Return to the south for sunset.", [
				"Fontainhas heritage walk",
				"Goan cooking session and lunch",
				"Free evening"
			], "110 km", "Boutique hotel near Palolem", "Breakfast, lunch", img$2("food"), "5 m"),
			d(3, "A free day by the sea", "South Goa", "A whole day with nothing scheduled. Your host can arrange kayaking, a spice garden visit or a yoga class; or simply stay on the sand.", [
				"Free day",
				"Optional kayaking or yoga",
				"Sunset at a headland"
			], "0 km", "Boutique hotel near Palolem", "Breakfast", img$2("goa"), "5 m"),
			d(4, "One last breakfast", "Goa", "A slow breakfast and an airport transfer timed to your flight.", ["Airport transfer"], "60 km", "—", "Breakfast", img$2("goa"), "5 m")
		],
		inclusions: [
			"Three nights in a boutique hotel near Palolem",
			"Daily breakfast and one lunch",
			"Airport transfers in Goa",
			"Fontainhas heritage walk",
			"Hands-on Goan cooking session"
		],
		exclusions: [
			"Flights or trains to Goa",
			"Optional activities and water sports",
			"Travel insurance",
			"Personal expenses and tips",
			"Meals not listed"
		],
		accommodation: "Three nights in a small boutique hotel a short walk from Palolem beach. Rooms are twin or double sharing with private bathrooms and air conditioning.",
		requirements: [
			"Easy fitness; no special preparation needed",
			"Carry a valid government photo ID for hotel check-in",
			"Beach water sports are optional and at your own risk",
			"December and January are busy; book early"
		],
		gallery: [img$2("goa"), img$2("food")],
		departures: [
			{
				date: "2027-01-08",
				totalSeats: 12,
				seatsLeft: 8,
				status: "available"
			},
			{
				date: "2027-02-12",
				totalSeats: 12,
				seatsLeft: 5,
				status: "filling-fast"
			},
			{
				date: "2027-03-12",
				totalSeats: 12,
				seatsLeft: 9,
				status: "available"
			},
			{
				date: "2027-11-13",
				totalSeats: 12,
				seatsLeft: 10,
				status: "available"
			},
			{
				date: "2027-12-10",
				totalSeats: 12,
				seatsLeft: 0,
				status: "waitlist"
			}
		]
	}
];
// src/data/experiences.ts
var img$1 = (name) => `/images/${name}.webp`;
img$1("taj"), img$1("houseboat"), img$1("desert"), img$1("trek"), img$1("food"), img$1("village"), img$1("safari"), img$1("varanasi");
// src/data/itinerary.ts
var img = (name) => `/images/${name}.webp`;
img("village"), img("spiti"), img("ladakh"), img("trek"), img("village"), img("ladakh"), img("trek"), img("ladakh");
// src/data/site.ts
var ACCOMMODATIONS = [
	{
		id: "premium",
		label: "Premium stays",
		note: "4-star hotels and the best available boutique properties",
		supplement: 0
	},
	{
		id: "boutique",
		label: "Boutique & heritage",
		note: "Character-filled havelis, homestays and heritage properties",
		supplement: 6500
	},
	{
		id: "guesthouse",
		label: "Family-run guesthouses",
		note: "Simple, local and warm; the lowest illustrative price",
		supplement: -3e3
	},
	{
		id: "single",
		label: "Single-room preference",
		note: "A private room throughout, subject to availability",
		supplement: 15e3
	}
];
var TAX_RATE = .05;
var CONTACT = {
	eyebrow: "Talk to a travel planner",
	title: "Tell us where you would like to go.",
	body: "Ask about a journey on the site, request a private departure or tell us what you have in mind. This demo form validates your message and returns a reference; no email is sent until a real inbox is connected.",
	topics: [
		"A tour on the website",
		"A tailor-made journey",
		"An existing booking request",
		"Press or partnership",
		"Something else"
	]
};
// src/data/index.ts
var TOURS = [
	...HIMALAYAN_TOURS,
	...HERITAGE_TOURS,
	...LEISURE_TOURS
];
TOURS.flatMap((t) => t.departures.map((d) => ({
	id: `${t.slug}-${d.date}`,
	tourSlug: t.slug,
	tourTitle: t.title,
	destinationLabel: t.destinationLabel,
	category: t.category,
	days: t.days,
	price: t.price,
	...d
}))).sort((a, b) => a.date.localeCompare(b.date));
// src/shared/booking.ts
var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
function cleanPhone(value) {
	let digits = value.replace(/\D/g, "");
	if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
	if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
	return digits;
}
function isValidIndianPhone(value) {
	return /^[6-9]\d{9}$/.test(cleanPhone(value));
}
function isValidEmail(value) {
	return EMAIL_RE.test(value.trim());
}
function quoteBooking(tour, travellers, accommodationId) {
	const chosen = ACCOMMODATIONS.find((a) => a.id === accommodationId) ?? ACCOMMODATIONS[0];
	const count = Math.max(1, Math.floor(Number.isFinite(travellers) ? travellers : 1));
	const perPerson = tour.price + chosen.supplement;
	const subtotal = perPerson * count;
	const tax = Math.round(subtotal * TAX_RATE);
	return {
		perPerson,
		supplement: chosen.supplement,
		travellers: count,
		subtotal,
		taxRate: TAX_RATE,
		tax,
		total: subtotal + tax,
		accommodationLabel: chosen.label
	};
}
function validateBooking(body, tour) {
	const errors = {};
	const name = typeof body.fullName === "string" ? body.fullName.trim() : "";
	const email = typeof body.email === "string" ? body.email.trim() : "";
	const phone = typeof body.phone === "string" ? body.phone.trim() : "";
	const date = typeof body.date === "string" ? body.date : "";
	const accommodation = typeof body.accommodation === "string" ? body.accommodation : "";
	const travellers = Number(body.travellers);
	const notes = typeof body.specialRequirements === "string" ? body.specialRequirements.trim() : "";
	if (name.length < 2) errors.fullName = "Please enter your full name.";
	if (name.length > 100) errors.fullName = "Please keep your name under 100 characters.";
	if (!isValidEmail(email)) errors.email = "Enter a valid email address, such as name@example.com.";
	if (!isValidIndianPhone(phone)) errors.phone = "Enter a 10-digit Indian mobile number starting with 6, 7, 8 or 9.";
	if (!date || !tour.departures.some((d) => d.date === date)) errors.date = "Choose an available departure date for this journey.";
	if (!Number.isInteger(travellers) || travellers < 1 || travellers > tour.groupMax) errors.travellers = `Choose between 1 and ${tour.groupMax} travellers for this journey.`;
	if (!ACCOMMODATIONS.some((a) => a.id === accommodation)) errors.accommodation = "Choose an accommodation preference.";
	if (notes.length > 800) errors.specialRequirements = "Please keep special requirements under 800 characters.";
	if (body.consent !== true) errors.consent = "Please confirm that you understand this is a booking request, not a confirmed booking.";
	return errors;
}
function validateEnquiry(body) {
	const errors = {};
	const name = typeof body.name === "string" ? body.name.trim() : "";
	const email = typeof body.email === "string" ? body.email.trim() : "";
	const topic = typeof body.topic === "string" ? body.topic.trim() : "";
	const message = typeof body.message === "string" ? body.message.trim() : "";
	if (name.length < 2) errors.name = "Please enter your name.";
	if (name.length > 100) errors.name = "Please keep your name under 100 characters.";
	if (!isValidEmail(email)) errors.email = "Enter a valid email address.";
	if (!CONTACT.topics.includes(topic)) errors.topic = "Choose a topic.";
	if (message.length < 15) errors.message = "Tell us a little more (at least 15 characters).";
	if (message.length > 1500) errors.message = "Please keep your message under 1,500 characters.";
	if (body.consent !== true) errors.consent = "Please confirm that we may reply to your enquiry.";
	return errors;
}
function validateSubscribe(body) {
	const errors = {};
	const email = typeof body.email === "string" ? body.email.trim() : "";
	if (!isValidEmail(email)) errors.email = "Enter a valid email address.";
	if (email.length > 160) errors.email = "That email address is too long.";
	return errors;
}
// src/worker/index.ts
var app = new Hono();
var reference = (prefix) => `${prefix}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
async function readBody(req) {
	try {
		const body = await req.json();
		return body && typeof body === "object" && !Array.isArray(body) ? body : null;
	} catch {
		return null;
	}
}
var invalid = (fieldErrors) => Response.json({
	error: "Please check the highlighted fields.",
	fieldErrors
}, { status: 422 });
var badJson = () => Response.json({ error: "Send a JSON object." }, { status: 400 });
app.get("/api/health", (c) => c.json({ ok: true }));
app.get("/api/tours", (c) => c.json({ tours: TOURS.map((t) => ({
	slug: t.slug,
	title: t.title,
	price: t.price,
	days: t.days,
	departures: t.departures
})) }));
app.post("/api/bookings", async (c) => {
	const body = await readBody(c.req.raw);
	if (!body) return badJson();
	const tour = TOURS.find((t) => t.slug === body.tour);
	if (!tour) return Response.json({
		error: "Choose a valid tour package.",
		fieldErrors: { tour: "Choose a valid tour package." }
	}, { status: 422 });
	const errors = validateBooking(body, tour);
	if (Object.keys(errors).length) return invalid(errors);
	const dep = tour.departures.find((d) => d.date === body.date);
	if (dep.status === "sold-out") return invalid({ date: "This sample departure is sold out. Please choose another date." });
	const selected = dep.status === "waitlist" || body.waitlist === true;
	const quote = quoteBooking(tour, Number(body.travellers), body.accommodation);
	return c.json({
		ok: true,
		reference: reference(selected ? "BT-W" : "BT"),
		waitlist: selected,
		tour: {
			slug: tour.slug,
			title: tour.title
		},
		date: body.date,
		quote,
		message: selected ? "Your waitlist request has been recorded in this demo. No payment is needed." : "Your booking request has been recorded in this demo. No payment has been taken."
	}, { status: 201 });
});
app.post("/api/enquiries", async (c) => {
	const body = await readBody(c.req.raw);
	if (!body) return badJson();
	const errors = validateEnquiry(body);
	if (Object.keys(errors).length) return invalid(errors);
	return c.json({
		ok: true,
		reference: reference("BT-E"),
		message: "Your enquiry has been recorded in this demo."
	}, { status: 201 });
});
app.post("/api/subscribe", async (c) => {
	const body = await readBody(c.req.raw);
	if (!body) return badJson();
	const errors = validateSubscribe(body);
	if (Object.keys(errors).length) return invalid(errors);
	return c.json({
		ok: true,
		reference: reference("BT-N"),
		message: "You are on the sample newsletter list."
	}, { status: 201 });
});
app.all("/api/*", (c) => c.json({ error: "Not found" }, 404));
app.all("*", (c) => c.env.ASSETS.fetch(c.req.raw));
// \0virtual:cloudflare/worker-entry
var worker_entry_default = app ?? {};
export { worker_entry_default as default };

//# sourceMappingURL=index.js.map