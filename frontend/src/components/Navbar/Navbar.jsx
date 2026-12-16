import { Badge, Button, Dropdown, Spin, Tag } from "antd";
import { BellOutlined, CalendarOutlined, CheckCircleFilled, CloseOutlined, CompassOutlined, DownOutlined, HomeOutlined, InfoCircleOutlined, LogoutOutlined, MailOutlined, MenuFoldOutlined, MenuUnfoldOutlined, MoreOutlined, QuestionCircleOutlined, ReadOutlined, SafetyCertificateOutlined, SearchOutlined, SettingOutlined, SolutionOutlined, TeamOutlined, UserAddOutlined, UserOutlined } from "@ant-design/icons";
import { useLocation, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { deleteAllNotifications, deleteNotification, getNotifications, markNotificationsRead } from "../../DataProvider/AuthDataProvider";
import BrandLogo from "./BrandLogo";
import NavigationLink from "./NavigationLink";
import "./Navbar.css";
import { hasFeaturePermission } from "../../permissions";
import { clearStoredToken } from "../../DataProvider/axiosInstance";

const navigationItems = [
  { to: "/home", label: "Home", icon: HomeOutlined, feature: "home" },
  { to: "/jobs", label: "Jobs", icon: SolutionOutlined, feature: "jobs" },
  { to: "/find-partners", label: "Find Partners", icon: SearchOutlined, feature: "findPartners" },
  { to: "/connections", label: "My Connections", icon: TeamOutlined, feature: "connections" },
  { to: "/requests", label: "My Requests", icon: UserAddOutlined, feature: "requests" },
  { to: "/help", label: "Help", icon: QuestionCircleOutlined },
];

const publicNavigationItems = [
  { to: "/about", label: "About", icon: InfoCircleOutlined },
  { to: "/how-matching-works", label: "How it works", icon: CompassOutlined },
  { to: "/blog", label: "Journal", icon: ReadOutlined },
  { to: "/help", label: "Help", icon: QuestionCircleOutlined },
];

const notificationTitle = (item) => item.type === "connection_accepted" ? `${item.actor?.name || "A partner"} accepted your request` : item.type === "message" ? `${item.actor?.name || "A partner"} sent you a message` : `${item.actor?.name || "A partner"} sent you a connection request`;
const notificationTime = (date) => date ? new Date(date).toLocaleDateString([], { month: "short", day: "numeric" }) : "";
const getInitials = (name = "") => name.split(" ").filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "U";

export default function Navbar({ isAuthenticated, collapsed, onToggleCollapsed, currentUser: activeUser }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const isSystemPath = pathname === "/email/configuration" || pathname === "/email/scheduler";
  const canViewNotifications = hasFeaturePermission(activeUser, "connections") || hasFeaturePermission(activeUser, "requests");
  const [systemNavigationOpen, setSystemNavigationOpen] = useState(isSystemPath);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState([]);
  const [isNotificationLoading, setIsNotificationLoading] = useState(false);
  const [currentUser, setCurrentUser] = useState(() => { try { return JSON.parse(localStorage.getItem("currentUser")) || {}; } catch { return {}; } });
  const canViewJobs = ["jobs", "emailHistory", "emailScheduler"].some((feature) => hasFeaturePermission(currentUser, feature));
  const canViewEmailConfiguration = hasFeaturePermission(currentUser, "emailConfiguration");
  const canViewEmailScheduler = hasFeaturePermission(currentUser, "emailScheduler");
  useEffect(() => { setCurrentUser(activeUser || {}); }, [activeUser]);
  useEffect(() => { if (!isAuthenticated || !canViewNotifications) return; getNotifications().then((response) => { setUnreadCount(response.unreadCount || 0); setNotifications(response.notifications || []); }).catch(() => {}); }, [isAuthenticated, canViewNotifications]);
  const handleNotificationOpen = async (open) => {
    if (!open) return;
    setIsNotificationLoading(true);
    try {
      const response = await getNotifications();
      setNotifications(response.notifications || []);
      setUnreadCount(0);
      await markNotificationsRead();
    } catch { /* The navbar remains usable when notifications are unavailable. */ }
    finally { setIsNotificationLoading(false); }
  };
  const removeNotification = async (notificationId) => {
    setNotifications((items) => items.filter((item) => item._id !== notificationId));
    try { await deleteNotification(notificationId); } catch { getNotifications().then((response) => { setNotifications(response.notifications || []); setUnreadCount(response.unreadCount || 0); }).catch(() => {}); }
  };
  const removeAllNotifications = async () => {
    const previousNotifications = notifications;
    setNotifications([]);
    setUnreadCount(0);
    try { await deleteAllNotifications(); } catch { setNotifications(previousNotifications); }
  };
  const signOut = () => { clearStoredToken(); localStorage.removeItem("currentUser"); localStorage.removeItem("verificationSkipped"); navigate("/login", { replace: true }); };
  const mobilePrimaryItems = navigationItems.filter((item) =>
    ["/home", "/find-partners", "/connections", "/requests"].includes(item.to) &&
    (!item.feature || hasFeaturePermission(currentUser, item.feature)));
  const mobileMoreItems = [
    ...(canViewJobs ? [{ key: "/jobs", label: "Jobs", icon: <SolutionOutlined /> }] : []),
    { key: "/help", label: "Help", icon: <QuestionCircleOutlined /> },
    ...((canViewEmailConfiguration || canViewEmailScheduler) ? [{
      type: "group",
      label: "Email",
      children: [
        ...(canViewEmailConfiguration ? [{ key: "/email/configuration", label: "Email configuration", icon: <MailOutlined /> }] : []),
        ...(canViewEmailScheduler ? [{ key: "/email/scheduler", label: "Cron scheduler", icon: <CalendarOutlined /> }] : []),
      ],
    }] : []),
    ...(currentUser.accountRole === "admin" ? [{
      type: "group",
      label: "Administration",
      children: [{ key: "/admin/roles-permissions", label: "Roles & permissions", icon: <SafetyCertificateOutlined /> }],
    }] : []),
  ];
  const isMobileMoreActive = ["/jobs", "/help", "/email/configuration", "/email/scheduler", "/admin/roles-permissions"].includes(pathname);

  return <>
    <header className="home-nav">
      <div className="home-nav-inner">
        {isAuthenticated ? <button type="button" className="sidebar-toggle" onClick={onToggleCollapsed} aria-label={collapsed ? "Expand navigation" : "Collapse navigation"} title={collapsed ? "Expand navigation" : "Collapse navigation"}>{collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}</button> : <BrandLogo />}
        {!isAuthenticated && <nav className="workspace-links public-links" aria-label="Main navigation">{publicNavigationItems.map((item) => <NavigationLink key={item.to} {...item} />)}</nav>}
        <div className={`home-actions${isAuthenticated ? "" : " public-actions"}`}>
          {isAuthenticated ? <>
            {canViewNotifications && <div className="nav-action-container">
              <Dropdown
                trigger={["click"]}
                onOpenChange={handleNotificationOpen}
                dropdownRender={() => <div className="notification-popover">
                  <div className="notification-popover-header">
                    <strong>Notifications</strong>
                    {notifications.length
                      ? <button type="button" className="clear-notifications-button" onClick={removeAllNotifications}>Clear all</button>
                      : <span>All caught up</span>}
                  </div>
                  {isNotificationLoading ? <Spin /> : notifications.length
                    ? notifications.slice(0, 5).map((item) => <div className={`notification-popover-item${item.readAt ? "" : " unread"}`} key={item._id}>
                      <CheckCircleFilled />
                      <div><strong>{notificationTitle(item)}</strong><span>{notificationTime(item.createdAt)}</span></div>
                      <button type="button" className="remove-notification-button" aria-label={`Clear notification from ${item.actor?.name || "partner"}`} onClick={(event) => { event.stopPropagation(); removeNotification(item._id); }}><CloseOutlined /></button>
                    </div>)
                    : <p>No new activity yet.</p>}
                </div>}
              >
                <button type="button" className={`notification-button${unreadCount ? " has-unread" : ""}`} aria-label="Open notifications">
                  <Badge count={unreadCount} size="small"><BellOutlined /></Badge>
                </button>
              </Dropdown>
            </div>}
            <div className="nav-action-container">
              <Dropdown
                trigger={["click"]}
                menu={{ items: [{ key: "profile", label: "View profile", icon: <UserOutlined /> }, { type: "divider" }, { key: "logout", label: "Log out", icon: <LogoutOutlined />, danger: true }], onClick: ({ key }) => key === "profile" ? navigate("/profile") : signOut() }}
                placement="bottomRight"
              >
                <button type="button" className="profile-menu-button" aria-label="Open profile menu">
                  <span className="profile-menu-avatar">{currentUser.photoUrl ? <img src={currentUser.photoUrl} alt="" /> : getInitials(currentUser.name)}</span>
                  <span className="profile-menu-name">{currentUser.name || "Profile"}</span>
                  <Tag className={`account-role-badge${currentUser.accountRole === "admin" ? " is-admin" : ""}`}>{currentUser.accountRole === "admin" ? "Admin" : "User"}</Tag>
                </button>
              </Dropdown>
            </div>
          </> : <>
            <Button type="text" className="public-signin" onClick={() => navigate("/login")}>Sign in</Button>
            <Button type="primary" onClick={() => navigate("/register")}>Get started</Button>
          </>}
        </div>
      </div>
    </header>
    {isAuthenticated && <aside className="workspace-sidebar" aria-label="Workspace navigation">
      <BrandLogo />
      <nav className="workspace-links desktop-workspace-links" aria-label="Main navigation">
        {navigationItems.filter((item) => !item.feature || (item.to === "/jobs"
          ? ["jobs", "emailHistory", "emailScheduler"].some((feature) => hasFeaturePermission(currentUser, feature))
          : hasFeaturePermission(currentUser, item.feature))).map((item) => <NavigationLink key={item.label} {...item} collapsed={collapsed} />)}
          {(hasFeaturePermission(currentUser, "emailConfiguration") || hasFeaturePermission(currentUser, "emailScheduler")) && <div className={`workspace-nav-group${systemNavigationOpen ? " expanded" : ""}`}>
            <button type="button" className={`workspace-link workspace-group-toggle${isSystemPath ? " active" : ""}`} onClick={() => setSystemNavigationOpen((open) => !open)} aria-expanded={systemNavigationOpen}>
              <SettingOutlined /><span className="workspace-link-label">System</span><DownOutlined className="workspace-group-chevron" />
            </button>
            {systemNavigationOpen && <div className="workspace-sub-links">
              {hasFeaturePermission(currentUser, "emailConfiguration") && <NavigationLink to="/email/configuration" label="Email configuration" icon={MailOutlined} collapsed={collapsed} />}
              {hasFeaturePermission(currentUser, "emailScheduler") && <NavigationLink to="/email/scheduler" label="Cron scheduler" icon={CalendarOutlined} collapsed={collapsed} />}
            </div>}
          </div>}
          {currentUser.accountRole === "admin" && <NavigationLink to="/admin/roles-permissions" label="Roles & permissions" icon={SafetyCertificateOutlined} collapsed={collapsed} />}
      </nav>
      <nav className="workspace-links mobile-workspace-links" aria-label="Primary mobile navigation">
        {mobilePrimaryItems.map((item) => <NavigationLink key={item.to} {...item} label={item.to === "/connections" ? "Connections" : item.label} />)}
        <Dropdown
          trigger={["click"]}
          placement="topRight"
          menu={{ items: mobileMoreItems, onClick: ({ key }) => navigate(key) }}
        >
          <button type="button" className={`workspace-link workspace-more-button${isMobileMoreActive ? " active" : ""}`} aria-label="More destinations" aria-haspopup="menu">
            <MoreOutlined /><span className="workspace-link-label">More</span>
          </button>
        </Dropdown>
      </nav>
    </aside>}
  </>;
}