import { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Button, Card, Descriptions, Empty, Input, Select, Spin, Table, Tag } from "antd";
import { CalendarOutlined, ClockCircleOutlined, MailOutlined, ReloadOutlined, SearchOutlined } from "@ant-design/icons";
import { getEmailHistory, getEmailSchedules } from "../DataProvider/EmailDataProvider";
import { hasFeaturePermission } from "../permissions";
import WorkspacePage from "./WorkspacePage";
import "./JobsPage.css";

const statusColor = { pending: "processing", sent: "success", failed: "error" };
const statusLabel = { pending: "Pending", sent: "Sent", failed: "Failed" };

const formatDate = (date, timezone) => {
  if (!date) return "Not recorded";
  const parsedDate = new Date(date);
  if (Number.isNaN(parsedDate.getTime())) return "Not recorded";
  return parsedDate.toLocaleString([], timezone
    ? { dateStyle: "medium", timeStyle: "short", timeZone: timezone }
    : { dateStyle: "medium", timeStyle: "short" });
};

const getHistoryFilters = (query, search) => ({
  origin: query.channel === "email" ? "manual" : query.channel === "cron" ? "scheduled" : undefined,
  status: query.status === "all" ? undefined : query.status,
  search: search.trim() || undefined,
});

export default function JobsPage({ currentUser }) {
  const canViewHistory = hasFeaturePermission(currentUser, "emailHistory");
  const canViewSchedules = hasFeaturePermission(currentUser, "emailScheduler");
  const [entries, setEntries] = useState([]);
  const [schedules, setSchedules] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [schedulesLoading, setSchedulesLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const [schedulesError, setSchedulesError] = useState("");
  const [query, setQuery] = useState({ channel: "all", status: "all", page: 1, pageSize: 20 });
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [pagination, setPagination] = useState({ current: 1, pageSize: 20, total: 0 });

  const loadHistory = useCallback(async (page, pageSize, historyFilters) => {
    if (!canViewHistory) return;
    setHistoryLoading(true);
    setHistoryError("");
    try {
      const response = await getEmailHistory(page, pageSize, historyFilters);
      setEntries(response.entries || []);
      setPagination({ current: response.page, pageSize: response.limit, total: response.total });
    } catch (error) {
      setHistoryError(error.response?.data?.message || "Email activity could not be loaded.");
    } finally {
      setHistoryLoading(false);
    }
  }, [canViewHistory]);

  const loadSchedules = useCallback(async () => {
    if (!canViewSchedules) return;
    setSchedulesLoading(true);
    setSchedulesError("");
    try {
      const response = await getEmailSchedules();
      setSchedules(response.schedules || []);
    } catch (error) {
      setSchedulesError(error.response?.data?.message || "Cron schedules could not be loaded.");
    } finally {
      setSchedulesLoading(false);
    }
  }, [canViewSchedules]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search);
      setQuery((current) => current.page === 1 ? current : { ...current, page: 1 });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    loadHistory(query.page, query.pageSize, getHistoryFilters(query, debouncedSearch));
  }, [debouncedSearch, loadHistory, query]);

  useEffect(() => {
    loadSchedules();
  }, [loadSchedules]);

  const visibleSchedules = useMemo(() => {
    const query = debouncedSearch.trim().toLocaleLowerCase();
    return schedules.filter((schedule) => !query || [
      schedule.name,
      schedule.recipient,
      schedule.cronExpression,
      schedule.template?.name,
      schedule.template?.subject,
    ].some((value) => value?.toLocaleLowerCase().includes(query)));
  }, [debouncedSearch, schedules]);

  const refresh = () => {
    loadHistory(query.page, query.pageSize, getHistoryFilters(query, debouncedSearch));
    loadSchedules();
  };

  const columns = [
    {
      title: "Date",
      dataIndex: "createdAt",
      key: "createdAt",
      width: 175,
      render: (value) => formatDate(value),
    },
    {
      title: "Type",
      dataIndex: "origin",
      key: "origin",
      width: 140,
      render: (value, entry) => value === "scheduled"
        ? <Tag color="purple"><ClockCircleOutlined /> {entry.scheduleName || "Cron email"}</Tag>
        : <Tag color="blue"><MailOutlined /> Email</Tag>,
    },
    { title: "Recipient", dataIndex: "recipient", key: "recipient", ellipsis: true },
    { title: "Subject", dataIndex: "subject", key: "subject", ellipsis: true },
    { title: "Template", dataIndex: "templateName", key: "templateName", ellipsis: true },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      width: 110,
      render: (value) => <Tag color={statusColor[value]}>{statusLabel[value] || value}</Tag>,
    },
  ];

  return (
    <WorkspacePage
      eyebrow="COMMUNICATIONS · AUTOMATION"
      title="Jobs"
      description="Review email delivery activity and cron schedules together in one workspace."
      className="jobs-page"
    >
      <section className="jobs-overview" aria-label="Email and cron overview">
        <div className="jobs-overview-copy">
          <span>ACTIVITY CENTER</span>
          <h2>Every delivery, one clear timeline.</h2>
          <p>Search email attempts, review scheduled runs, and inspect delivery details without leaving Jobs.</p>
        </div>
        <div className="jobs-overview-stats">
          <div><strong>{canViewHistory ? pagination.total : "—"}</strong><span>matching deliveries</span></div>
          <div><strong>{canViewSchedules ? schedules.filter((schedule) => schedule.enabled).length : "—"}</strong><span>active cron jobs</span></div>
          <div><strong>{canViewSchedules ? schedules.filter((schedule) => !schedule.enabled).length : "—"}</strong><span>paused cron jobs</span></div>
        </div>
      </section>

      <div className="jobs-activity-toolbar">
        <Input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          prefix={<SearchOutlined />}
          placeholder="Search recipients, subjects, templates, or schedules"
          allowClear
          aria-label="Search email and cron activity"
        />
        <Select
          value={query.channel}
          onChange={(channel) => setQuery((current) => ({ ...current, channel, page: 1 }))}
          aria-label="Filter by activity type"
          options={[
            { value: "all", label: "All activity" },
            { value: "email", label: "Email", disabled: !canViewHistory },
            { value: "cron", label: "Cron work", disabled: !canViewHistory && !canViewSchedules },
          ]}
        />
        <Select
          value={query.status}
          onChange={(status) => setQuery((current) => ({ ...current, status, page: 1 }))}
          aria-label="Filter by delivery status"
          options={[
            { value: "all", label: "All statuses" },
            { value: "sent", label: "Sent" },
            { value: "pending", label: "Pending" },
            { value: "failed", label: "Failed" },
          ]}
        />
        <Button icon={<ReloadOutlined />} onClick={refresh} aria-label="Refresh activity" title="Refresh activity" />
      </div>

      {(!canViewHistory || !canViewSchedules) && (
        <Alert
          className="jobs-permission-note"
          type="info"
          showIcon
          message="Some activity is not available for your role"
          description="Email delivery history and cron schedule visibility require their respective permissions."
        />
      )}

      {query.channel !== "email" && canViewSchedules && (
        <section className="jobs-cron-section" aria-label="Cron schedules">
          <div className="jobs-section-heading">
            <div><span>RECURRING WORK</span><h2>Cron schedules</h2></div>
            <Tag><CalendarOutlined /> {visibleSchedules.length} schedules</Tag>
          </div>
          {schedulesError && <Alert type="error" showIcon message={schedulesError} action={<Button size="small" onClick={loadSchedules}>Try again</Button>} />}
          {schedulesLoading ? <div className="jobs-loading"><Spin /></div> : visibleSchedules.length ? (
            <div className="jobs-cron-grid">
              {visibleSchedules.map((schedule) => (
                <Card className={`jobs-cron-card${schedule.enabled ? "" : " paused"}`} key={schedule._id}>
                  <div className="jobs-cron-card-heading">
                    <div className="jobs-cron-icon"><ClockCircleOutlined /></div>
                    <div><h3>{schedule.name}</h3><span>{schedule.template?.name || "Template unavailable"}</span></div>
                    <Tag color={schedule.enabled ? "success" : "default"}>{schedule.enabled ? "Active" : "Paused"}</Tag>
                  </div>
                  <Descriptions size="small" column={1}>
                    <Descriptions.Item label="Recipient">{schedule.recipient}</Descriptions.Item>
                    <Descriptions.Item label="Template subject">{schedule.template?.subject || "Not recorded"}</Descriptions.Item>
                    <Descriptions.Item label="Schedule">{schedule.time} · {schedule.timezone}</Descriptions.Item>
                    <Descriptions.Item label="Cron expression">{schedule.cronExpression}</Descriptions.Item>
                    <Descriptions.Item label="Next run">{schedule.enabled ? formatDate(schedule.nextRunAt, schedule.timezone) : "Paused"}</Descriptions.Item>
                    <Descriptions.Item label="Last run">
                      {schedule.lastRunAt
                        ? <>{formatDate(schedule.lastRunAt, schedule.timezone)} · <Tag color={statusColor[schedule.lastRunStatus]}>{statusLabel[schedule.lastRunStatus] || schedule.lastRunStatus || "Unknown"}</Tag></>
                        : "No runs recorded"}
                    </Descriptions.Item>
                    {schedule.lastError && <Descriptions.Item label="Last error">{schedule.lastError}</Descriptions.Item>}
                  </Descriptions>
                </Card>
              ))}
            </div>
          ) : <Empty className="jobs-empty-state" description={debouncedSearch ? "No cron schedules match your search." : "No cron schedules found."} />}
        </section>
      )}

      {canViewHistory && (
        <section className="jobs-history-section" aria-label="Email delivery history">
          <div className="jobs-section-heading">
            <div><span>DELIVERY RECORDS</span><h2>{query.channel === "cron" ? "Cron delivery history" : "Email delivery history"}</h2></div>
            <Tag>{pagination.total} total</Tag>
          </div>
          {historyError && <Alert type="error" showIcon message={historyError} action={<Button size="small" onClick={refresh}>Try again</Button>} />}
          <Table
            rowKey="_id"
            columns={columns}
            dataSource={entries}
            loading={historyLoading}
            pagination={{
              ...pagination,
              showSizeChanger: true,
              pageSizeOptions: [10, 20, 50],
              showTotal: (total) => `${total} deliveries`,
            }}
            onChange={(nextPagination) => setQuery((current) => ({
              ...current,
              page: nextPagination.current,
              pageSize: nextPagination.pageSize,
            }))}
            expandable={{
              expandedRowRender: (entry) => (
                <Descriptions className="jobs-delivery-details" bordered size="small" column={{ xs: 1, sm: 2 }}>
                  <Descriptions.Item label="Sender">{entry.sender || "Not recorded"}</Descriptions.Item>
                  <Descriptions.Item label="Recipient">{entry.recipient}</Descriptions.Item>
                  <Descriptions.Item label="Source">
                    {entry.origin === "scheduled" ? `Cron · ${entry.scheduleName || "Scheduled email"}` : "Manual email"}
                  </Descriptions.Item>
                  <Descriptions.Item label="Template">{entry.templateName || "Not recorded"}</Descriptions.Item>
                  <Descriptions.Item label="Subject">{entry.subject}</Descriptions.Item>
                  <Descriptions.Item label={entry.status === "failed" ? "Failure reason" : "Delivery response"}>
                    {entry.status === "failed"
                      ? entry.failureReason || "Failure details were not recorded."
                      : entry.status === "sent"
                        ? entry.successMessage || "Email accepted by the mail server."
                        : "Delivery is still processing."}
                  </Descriptions.Item>
                  <Descriptions.Item label="Provider message ID">{entry.providerMessageId || "Not recorded"}</Descriptions.Item>
                  <Descriptions.Item label="Date">{formatDate(entry.createdAt)}</Descriptions.Item>
                  {entry.previewUrl && <Descriptions.Item label="Test email preview"><a href={entry.previewUrl} target="_blank" rel="noreferrer">Open preview</a></Descriptions.Item>}
                </Descriptions>
              ),
              rowExpandable: (entry) => Boolean(entry._id),
            }}
            locale={{ emptyText: "No email delivery attempts match these filters." }}
            scroll={{ x: 1000 }}
          />
        </section>
      )}
    </WorkspacePage>
  );
}
