import { Alert, App as AntApp, Button, Input, Modal, Pagination, Popconfirm, Select, Spin, Tag } from "antd";
import { BulbOutlined, CheckCircleOutlined, ClockCircleOutlined, DeleteOutlined, EnvironmentOutlined, LinkOutlined, PlusOutlined, RocketOutlined, SearchOutlined, UsergroupAddOutlined } from "@ant-design/icons";
import { useEffect, useState } from "react";
import { cancelConnectionRequest, deleteManagedUser, getConnectionRequests, getUsers, sendConnectionRequest } from "../DataProvider/AuthDataProvider";
import WorkspacePage from "./WorkspacePage";
import "./FindPartnersPage.css";
import { hasFeaturePermission } from "../permissions";

const roles = ["Founder", "Investor", "Mentor", "Professional", "Freelancer", "Student", "Other"];
const getInitials = (name = "") => name.split(" ").filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "U";

export default function FindPartnersPage() {
  const profile = JSON.parse(localStorage.getItem("currentUser") || "{}");
  const profileId = String(profile._id || profile.id || "");
  const [partners, setPartners] = useState([]);
  const [loadError, setLoadError] = useState("");
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(6);
  const [totalUsers, setTotalUsers] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [requestingId, setRequestingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [requestedIds, setRequestedIds] = useState([]);
  const [selectedPartner, setSelectedPartner] = useState(null);
  const [profilePartner, setProfilePartner] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [cooldownUntil, setCooldownUntil] = useState(null);
  const [connectNotice, setConnectNotice] = useState(null);
  const isAdmin = profile.accountRole === "admin";
  const canConnect = isAdmin || (profile.profileCompletion || 20) >= 75;
  const canManageRequests = hasFeaturePermission(profile, "requests");
  const { notification } = AntApp.useApp();
  useEffect(() => {
    let isCurrent = true;
    setIsLoading(true);
    setLoadError("");
    getUsers({ search, role, page, pageSize }).then((response) => {
      if (isCurrent) {
        setPartners(response.users || []);
        setTotalUsers(response.pagination?.total ?? response.users?.length ?? 0);
        if (response.pagination?.page && response.pagination.page !== page) setPage(response.pagination.page);
      }
    }).catch((error) => {
      if (isCurrent) {
        setPartners([]);
        setTotalUsers(0);
        setLoadError(error?.response?.data?.message || "Could not load partners. Please try again.");
      }
    }).finally(() => {
      if (isCurrent) setIsLoading(false);
    });
    return () => { isCurrent = false; };
  }, [search, role, page, pageSize]);
  useEffect(() => {
    if (!canManageRequests) return undefined;
    getConnectionRequests().then((response) => {
      const requests = response.requests || [];
      setRequestedIds(requests.filter((request) => String(request.requestedBy) === profileId && request.status === "pending" && request.user?._id).map((request) => ({ userId: String(request.user._id), connectionId: request._id })));
      const latestCooldown = requests.find((request) => String(request.requestedBy) === profileId && request.cooldownUntil && new Date(request.cooldownUntil) > new Date());
      setCooldownUntil(latestCooldown?.cooldownUntil || null);
    }).catch(() => {});
  }, [profileId, canManageRequests]);
  const handleRequest = async () => {
    if (!selectedPartner) return;
    try {
      setRequestingId(selectedPartner._id);
      const response = await sendConnectionRequest(selectedPartner._id);
      setRequestedIds((current) => [...current, { userId: String(selectedPartner._id), connectionId: response?.connectionId }]);
      setIsModalOpen(false);
    } catch (error) {
      setConnectNotice({ title: "A little more time", message: error?.response?.data?.message || "Could not send connection request.", retryAt: error?.response?.data?.retryAt });
    } finally {
      setRequestingId(null);
    }
  };
  const openConnect = (partner) => {
    if (!canConnect) {
      setConnectNotice({ title: "Finish your profile first", message: "Complete at least 75% of your profile before sending a connection request." });
      return;
    }
    setSelectedPartner(partner);
    setIsModalOpen(true);
  };
  const handleDeletePartner = async (partner) => {
    setDeletingId(partner._id);
    try {
      await deleteManagedUser(partner._id);
      setPartners((current) => current.filter((item) => String(item._id) !== String(partner._id)));
      setTotalUsers((total) => Math.max(0, total - 1));
      if (partners.length === 1 && page > 1) setPage((current) => Math.max(1, current - 1));
      notification.success({ message: "User account deleted", description: `${partner.name}'s account and related data were removed.` });
    } catch (error) {
      notification.error({
        message: "Could not delete user account",
        description: error?.response?.data?.message || "Please try again.",
      });
    } finally {
      setDeletingId(null);
    }
  };
  const pendingCount = requestedIds.length;
  const profileCount = totalUsers;
  const roleCount = new Set(partners.map((partner) => partner.role).filter(Boolean)).size;
  const handleCancel = async (userId) => {
    const request = requestedIds.find((item) => String(item.userId) === String(userId))?.connectionId;
    if (!request) return;
    try {
      setRequestingId(userId);
      await cancelConnectionRequest(request);
      setRequestedIds((current) => current.filter((item) => item.userId !== userId));
    } catch (error) {
      window.alert(error?.response?.data?.message || "Could not cancel connection request.");
    } finally { setRequestingId(null); }
  };
  return (
    <WorkspacePage eyebrow="DISCOVER PEOPLE" title="Find your next partner" description="Build a trusted network with people whose skills, goals, and experience complement your own." action="My requests">
      {!isAdmin && !canConnect && <Alert type="warning" showIcon message="Complete at least 75% of your profile to send connection requests." description="You can still browse recommendations while your verification is pending." />}
      <section className="discovery-pulse" aria-label="Discovery summary"><div className="pulse-title"><RocketOutlined /><h2>Make every introduction count</h2><span className="pulse-status"><CheckCircleOutlined /> {cooldownUntil ? "Cooldown active" : "Live directory"}</span></div><div className="pulse-metrics"><div><strong>{profileCount}</strong><span>people</span></div><div><strong>{roleCount}</strong><span>career paths</span></div><div><strong>{pendingCount}</strong><span>requests</span></div></div></section>
      <div className="partner-filters"><Input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} prefix={<SearchOutlined />} placeholder="Search people, roles, or expertise" allowClear /><Select value={role || undefined} onChange={(value) => { setRole(value || ""); setPage(1); }} placeholder="All roles" allowClear options={roles.map((item) => ({ value: item, label: item }))} /></div>
      {loadError ? <Alert type="error" showIcon message="Could not load partners" description={loadError} /> : isLoading ? <div className="partner-loading"><Spin /></div> : <section className="partner-grid" aria-label="Suggested partners">
        {partners.map((partner) => (
          <article className="partner-profile" key={partner._id}>
            <div className="partner-avatar">{partner.photoUrl ? <img src={partner.photoUrl} alt="" /> : getInitials(partner.name)}</div>
            <div className="partner-profile-main">
              <div className="partner-profile-heading"><div><h2>{partner.name}</h2><p>{partner.role || "Business professional"}</p></div><button type="button" className="icon-action" aria-label={`View ${partner.name}'s profile`} onClick={() => setProfilePartner(partner)}><LinkOutlined /></button></div>
              <span className="partner-location"><EnvironmentOutlined /> {partner.professionalField || "Open to new connections"}</span>
              <div className="partner-tags">{[partner.role, partner.professionalField].filter(Boolean).map((skill) => <Tag key={skill}>{skill}</Tag>)}</div>
              <div className="partner-fit"><BulbOutlined /> Complementary perspective</div>
              {!isAdmin && (!canManageRequests ? <Button block disabled>Requests access required</Button> : requestedIds.some((item) => String(item.userId) === String(partner._id)) ? <><div className="request-pending"><ClockCircleOutlined /> Request pending</div><Button danger block loading={String(requestingId) === String(partner._id)} onClick={() => handleCancel(partner._id)}>Withdraw request</Button></> : <Button type="primary" block icon={<PlusOutlined />} loading={String(requestingId) === String(partner._id)} onClick={() => openConnect(partner)}>Connect</Button>)}
              {isAdmin && <Popconfirm
                title="Delete this user account?"
                description="This permanently deletes the account, connections, messages, notifications, and email data."
                okText="Delete account"
                okButtonProps={{ danger: true }}
                onConfirm={() => handleDeletePartner(partner)}
              >
                <Button danger block icon={<DeleteOutlined />} loading={String(deletingId) === String(partner._id)}>
                  Delete account
                </Button>
              </Popconfirm>}
            </div>
          </article>
        ))}
        {!partners.length && <div className="partner-empty">No partners match those filters.</div>}
      </section>}
      {!loadError && !isLoading && totalUsers > 0 && <div className="partner-pagination"><Pagination current={page} pageSize={pageSize} total={totalUsers} showSizeChanger pageSizeOptions={["6", "12", "24"]} showTotal={(total, range) => `${range[0]}–${range[1]} of ${total} profiles`} onChange={(nextPage, nextPageSize) => { setPage(nextPage); setPageSize(nextPageSize); }} /></div>}
      <section className="partner-playbook"><div className="playbook-heading"><span className="find-partners-kicker"><UsergroupAddOutlined /> A BETTER FIRST MOVE</span><h2>Start with what matters.</h2></div><div className="playbook-grid"><article><span>01</span><h3>Shared momentum</h3><p>Find someone moving toward a goal you understand.</p></article><article><span>02</span><h3>Useful contrast</h3><p>Look for experience that complements your own.</p></article><article><span>03</span><h3>One clear question</h3><p>Make your first message easy to answer.</p></article></div></section>
      <Modal className="partner-modal" title="Send connection request" open={isModalOpen} onCancel={() => setIsModalOpen(false)} footer={[<Button key="cancel" onClick={() => setIsModalOpen(false)}>Keep browsing</Button>, <Button key="send" type="primary" loading={requestingId === selectedPartner?._id} onClick={handleRequest}>Send request</Button>]}>
        <div className="connect-modal-copy"><div className="partner-avatar">{selectedPartner?.photoUrl ? <img src={selectedPartner.photoUrl} alt="" /> : getInitials(selectedPartner?.name)}</div><p>You are sending a connection request to <strong>{selectedPartner?.name}</strong>. Requests expire automatically after 7 days, and you can withdraw it any time before they respond.</p></div>
      </Modal>
      <Modal className="partner-modal" title={connectNotice?.title} open={Boolean(connectNotice)} onCancel={() => setConnectNotice(null)} footer={<Button type="primary" onClick={() => setConnectNotice(null)}>Understood</Button>}><p className="connect-notice-copy">{connectNotice?.message}</p>{connectNotice?.retryAt ? <p className="connect-notice-time"><ClockCircleOutlined /> Available {new Date(connectNotice.retryAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}</p> : null}</Modal>
      <Modal
        className="partner-modal partner-profile-modal"
        title="Partner profile"
        open={Boolean(profilePartner)}
        onCancel={() => setProfilePartner(null)}
        footer={[
          <Button key="close" onClick={() => setProfilePartner(null)}>Close</Button>,
          !isAdmin && <Button key="connect" type="primary" icon={<PlusOutlined />} onClick={() => { const partner = profilePartner; setProfilePartner(null); openConnect(partner); }}>Connect</Button>,
        ]}
      >
        {profilePartner && (
          <div className="partner-profile-detail">
            <div className="partner-profile-detail-header">
              <div className="partner-avatar">{profilePartner.photoUrl ? <img src={profilePartner.photoUrl} alt={profilePartner.name} /> : getInitials(profilePartner.name)}</div>
              <div><h2>{profilePartner.name}</h2><p>{profilePartner.role || "Business professional"}</p></div>
            </div>
            <dl>
              <dt>Professional field</dt><dd>{profilePartner.professionalField || "Not added"}</dd>
              <dt>Role</dt><dd>{profilePartner.role || "Not added"}</dd>
              <dt>Verification</dt><dd>{profilePartner.verificationStatus === "verified" ? "Verified" : "Verification pending or not completed"}</dd>
            </dl>
          </div>
        )}
      </Modal>
    </WorkspacePage>
  );
}
