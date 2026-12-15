/**
 * 单测入口的前置注册：把 ts-loader 挂到 Node 的模块解析流程里。
 */
import { register } from "node:module";

register("./ts-loader.mjs", import.meta.url);
