/**
 * Navigation model — port of core/prefs/NavItem.kt
 */

import BookOpenTextIcon from "@lucide/svelte/icons/book-open-text";
import HeartIcon from "@lucide/svelte/icons/heart";
import HardDriveIcon from "@lucide/svelte/icons/hard-drive";
import CompassIcon from "@lucide/svelte/icons/compass";
import LightbulbIcon from "@lucide/svelte/icons/lightbulb";
import RssIcon from "@lucide/svelte/icons/rss";
import RefreshCcwIcon from "@lucide/svelte/icons/refresh-ccw";
import BookmarkIcon from "@lucide/svelte/icons/bookmark";
import MoreHorizontalIcon from "@lucide/svelte/icons/ellipsis";
import type { Component } from "svelte";

export type NavId =
	| "history"
	| "favourites"
	| "local"
	| "explore"
	| "suggestions"
	| "feed"
	| "updated"
	| "bookmarks"
	| "more";

export interface NavItemDef {
	id: NavId;
	title: string;
	route: string;
	icon: Component;
}

export const NAV_ITEMS: NavItemDef[] = [
	{ id: "history", title: "History", route: "/history", icon: BookOpenTextIcon },
	{ id: "favourites", title: "Favourites", route: "/favourites", icon: HeartIcon },
	{ id: "local", title: "On device", route: "/local", icon: HardDriveIcon },
	{ id: "explore", title: "Explore", route: "/explore", icon: CompassIcon },
	{ id: "suggestions", title: "Suggestions", route: "/suggestions", icon: LightbulbIcon },
	{ id: "feed", title: "Feed", route: "/feed", icon: RssIcon },
	{ id: "updated", title: "Updated", route: "/updated", icon: RefreshCcwIcon },
	{ id: "bookmarks", title: "Bookmarks", route: "/bookmarks", icon: BookmarkIcon }
];

export const MORE_ITEM: NavItemDef = {
	id: "more",
	title: "More",
	route: "/more",
	icon: MoreHorizontalIcon
};

/** items pinned to the mobile bottom bar (Material bottom nav = 5 slots) */
export const BOTTOM_NAV: NavItemDef[] = [
	NAV_ITEMS[0],
	NAV_ITEMS[1],
	NAV_ITEMS[3],
	NAV_ITEMS[5],
	MORE_ITEM
];

export function navByRoute(pathname: string): NavItemDef | undefined {
	const all = [...NAV_ITEMS, MORE_ITEM];
	return (
		all.find((n) => pathname === n.route || pathname.startsWith(n.route + "/")) ??
		(pathname.startsWith("/manga/") ? NAV_ITEMS[0] : undefined)
	);
}
