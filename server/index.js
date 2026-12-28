"use strict";
if(process.env.PUBLIC_ORIGIN!=="https://ilhama.onrender.com"||process.env.ILHAMA_CLIENT_ORIGIN!=="https://ilhama.onrender.com"){
  throw Error("Paid Ilhama gateway origin is not configured");
}
require("../tools/ilhama-gateway/server.cjs");
