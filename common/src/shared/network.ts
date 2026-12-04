import { Networking } from "@flamework/networking";

interface CommonServerEvents {}

interface CommonClientEvents {}

interface CommonServerFunctions {}

interface CommonClientFunctions {}

export const CommonGlobalEvents = Networking.createEvent<CommonServerEvents, CommonClientEvents>();
export const CommonGlobalFunctions = Networking.createFunction<CommonServerFunctions, CommonClientFunctions>();
