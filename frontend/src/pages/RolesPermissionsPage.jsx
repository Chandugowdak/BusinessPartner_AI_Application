import { useEffect, useState } from "react";
import { App as AntApp, Button, Card, Form, Input, Modal, Spin, Switch, Tag } from "antd";
import { SafetyCertificateOutlined, UserAddOutlined } from "@ant-design/icons";
import { createManagedAdmin, getUserRolePermissions, updateUserRolePermissions } from "../DataProvider/AuthDataProvider";
import { FEATURE_PERMISSIONS } from "../permissions";
import WorkspacePage from "./WorkspacePage";
import "./RolesPermissionsPage.css";

export default function RolesPermissionsPage() {
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [rolePermissions, setRolePermissions] = useState(() =>
    Object.fromEntries(FEATURE_PERMISSIONS.map(({ key }) => [key, false])),
  );
  const [isSavingPermissions, setIsSavingPermissions] = useState(false);
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [isCreatingAdmin, setIsCreatingAdmin] = useState(false);
  const [adminForm] = Form.useForm();
  const { notification } = AntApp.useApp();
  useEffect(() => {
    let active = true;
    getUserRolePermissions()
      .then((permissions) => {
        if (!active) return;
        setRolePermissions(permissions);
      })
      .catch((error) => {
        if (active) setLoadError(error?.response?.data?.message || "Could not load role permissions.");
      })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, []);

  const handlePermissionChange = async (feature, enabled) => {
    const permissions = Object.fromEntries(
      FEATURE_PERMISSIONS.map(({ key }) => [key, key === feature ? enabled : rolePermissions[key] === true]),
    );
    setIsSavingPermissions(true);
    try {
      const response = await updateUserRolePermissions(permissions);
      setRolePermissions(response.permissions);
      notification.success({ message: "User role access updated", description: "These component permissions apply to all standard users." });
    } catch (error) {
      notification.error({
        message: "Could not update access",
        description: error?.response?.data?.message || "Please try again.",
      });
    } finally {
      setIsSavingPermissions(false);
    }
  };

  const handleCreateAdmin = async (values) => {
    setIsCreatingAdmin(true);
    try {
      const response = await createManagedAdmin(values);
      notification.success({
        message: "Administrator created",
        description: `${response.user.name} can now sign in as an administrator.`,
      });
      adminForm.resetFields();
      setAdminModalOpen(false);
    } catch (error) {
      notification.error({
        message: "Could not create administrator",
        description: error?.response?.data?.message || "Please try again.",
      });
    } finally {
      setIsCreatingAdmin(false);
    }
  };

  return (
    <WorkspacePage
      eyebrow="ADMINISTRATION"
      title="Roles & permissions"
      description="Control which workspace features each standard user can access."
      className="roles-permissions-page"
    >
      <div className="roles-permissions-summary">
        <div className="roles-summary-icon"><SafetyCertificateOutlined /></div>
        <div>
          <strong>Two account roles</strong>
          <p>Configure component access for every standard user. Administrators always have unrestricted access.</p>
        </div>
      </div>

      <div className="roles-permissions-toolbar">
        <Button type="primary" icon={<UserAddOutlined />} onClick={() => setAdminModalOpen(true)}>
          Create administrator
        </Button>
      </div>

      <div className="role-permission-grid">
        <Card className="role-permission-card">
          <div className="role-permission-heading">
            <div>
              <strong>User role</strong>
              <span>Shared access for all standard user accounts</span>
            </div>
            <Tag color="blue">CONFIGURABLE</Tag>
          </div>
          <div className="feature-permission-list">
            {FEATURE_PERMISSIONS.map(({ key, label, description }) => (
              <div className="feature-permission-row" key={key}>
                <div className="feature-permission-copy">
                  <strong>{label}</strong>
                  <span>{description}</span>
                </div>
                <Switch
                  size="small"
                  checked={rolePermissions[key] === true}
                  disabled={isSavingPermissions}
                  loading={isSavingPermissions}
                  onChange={(enabled) => handlePermissionChange(key, enabled)}
                  aria-label={`${label} access for the User role`}
                />
              </div>
            ))}
          </div>
        </Card>

        <Card className="role-permission-card">
          <div className="role-permission-heading">
            <div>
              <strong>Admin role</strong>
              <span>All components are always available to administrators</span>
            </div>
            <Tag color="gold">FULL ACCESS</Tag>
          </div>
          <div className="feature-permission-list">
            {FEATURE_PERMISSIONS.map(({ key, label, description }) => (
              <div className="feature-permission-row" key={key}>
                <div className="feature-permission-copy">
                  <strong>{label}</strong>
                  <span>{description}</span>
                </div>
                <Switch size="small" checked disabled aria-label={`${label} access is always enabled for the Admin role`} />
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Modal
        title="Create administrator"
        open={adminModalOpen}
        onCancel={() => !isCreatingAdmin && setAdminModalOpen(false)}
        footer={null}
        destroyOnClose
      >
        <Form form={adminForm} layout="vertical" onFinish={handleCreateAdmin} requiredMark={false}>
          <Form.Item
            label="Full name"
            name="name"
            rules={[{ required: true, whitespace: true, message: "Enter the administrator's name." }]}
          >
            <Input autoComplete="name" />
          </Form.Item>
          <Form.Item
            label="Email address"
            name="email"
            rules={[
              { required: true, message: "Enter an email address." },
              { type: "email", message: "Enter a valid email address." },
            ]}
          >
            <Input autoComplete="email" />
          </Form.Item>
          <Form.Item
            label="Password"
            name="password"
            rules={[
              { required: true, message: "Create a password." },
              { min: 12, message: "Administrator passwords must contain at least 12 characters." },
            ]}
          >
            <Input.Password autoComplete="new-password" />
          </Form.Item>
          <Form.Item
            label="Confirm password"
            name="confirmPassword"
            dependencies={["password"]}
            rules={[
              { required: true, message: "Confirm the password." },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue("password") === value) return Promise.resolve();
                  return Promise.reject(new Error("The passwords do not match."));
                },
              }),
            ]}
          >
            <Input.Password autoComplete="new-password" />
          </Form.Item>
          <Button type="primary" htmlType="submit" block loading={isCreatingAdmin}>
            Create administrator
          </Button>
        </Form>
      </Modal>

      {loadError && <div className="roles-permissions-error" role="alert">{loadError}</div>}
      {isLoading ? (
        <div className="roles-permissions-loading"><Spin size="large" /></div>
      ) : null}
    </WorkspacePage>
  );
}
