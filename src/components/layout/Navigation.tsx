import { useState } from "react";
import { useSearch, useParams, Link } from "@tanstack/react-router";
import { buildViewPath, decodeCountyParam } from "@/lib/routes";
import {
  SlidersHorizontal as SettingOutlined,
  Menu as MenuOutlined,
  Table as TableOutlined,
  ScatterChart as DotChartOutlined,
  Globe as GlobalOutlined,
} from "lucide-react";

interface NavigationProps {
  updateShowOptions: (show: boolean) => void;
  showOptions: boolean;
}

export default function Navigation({ updateShowOptions, showOptions }: NavigationProps) {
  const [showMenuOnMobile, updateShowMenu] = useState(false);

  const toggleMenuShown = () => {
    updateShowMenu(!showMenuOnMobile);
  };

  return (
    <>
      <div className="flex flex-1 justify-end md:hidden">
        <button
          type="button"
          className="-m-2.5 inline-flex items-center justify-center rounded-md p-2.5"
          aria-label="Toggle navigation menu"
          aria-expanded={showMenuOnMobile}
          onClick={toggleMenuShown}
        >
          <MenuOutlined />
        </button>
      </div>
      <div className="md:hidden" role="dialog" aria-modal="true">
        {showMenuOnMobile && (
          <div className="p-2">
            <NavMenu updateShowOptions={updateShowOptions} showOptions={showOptions} />
          </div>
        )}
      </div>
      <div className="hidden md:flex md:flex-1 md:justify-end">
        <NavMenu updateShowOptions={updateShowOptions} showOptions={showOptions} />
      </div>
    </>
  );
}

const navItemClass = "block text-white text-left py-2 w-[90vw] text-base mx-auto md:w-auto md:py-0 md:px-4 md:mx-0 md:text-center";
const navLinkClass =
  "text-gray-300 hover:bg-gray-700 hover:text-white rounded-md px-3 py-2 text-sm font-medium cursor-pointer w-full text-left flex items-center";

function NavMenu({ updateShowOptions, showOptions }: NavigationProps) {
  const search = useSearch({ strict: false });
  const params = useParams({ strict: false });
  const countyFilter = decodeCountyParam(params.county);

  return (
    <div className="z-[999] bg-[#333] absolute left-0 top-10 w-screen py-2.5 md:relative md:bg-transparent md:top-0 md:w-auto md:p-0">
      <ul className="list-none m-0 p-0 overflow-hidden md:flex md:items-center">
        <li className={navItemClass}>
          <Link to={buildViewPath("map", countyFilter)} search={search} className={navLinkClass}>
            <GlobalOutlined className="mr-2 md:mr-1 h-4 w-4" />
            Map
          </Link>
        </li>
        <li className={navItemClass}>
          <Link to={buildViewPath("scatter", countyFilter)} search={search} className={navLinkClass}>
            <DotChartOutlined className="mr-2 md:mr-1 h-4 w-4" />
            Scatter Plot
          </Link>
        </li>
        <li className={navItemClass}>
          <Link to={buildViewPath("table", countyFilter)} search={search} className={navLinkClass}>
            <TableOutlined className="mr-2 md:mr-1 h-4 w-4" />
            Table
          </Link>
        </li>
        <li className={navItemClass}>
          <button
            type="button"
            className={navLinkClass}
            onClick={() => {
              updateShowOptions(!showOptions);
            }}
          >
            <SettingOutlined className="mr-2 md:mr-1 h-4 w-4" />
            Settings
          </button>
        </li>
      </ul>
    </div>
  );
}
