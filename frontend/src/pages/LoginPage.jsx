import { useState } from "react";
import { App as AntApp, Button, Checkbox, Form, Input, Modal, Select } from "antd";
import { ArrowRightOutlined, LockOutlined, MailOutlined } from "@ant-design/icons";
import { forgotPassword, loginUser } from "../DataProvider/AuthDataProvider";
import { setStoredToken } from "../DataProvider/axiosInstance";
import "./LoginForm.css";

/**
 * LoginForm
 * Pure form component — no page layout, no branding panel.
 * Meant to be rendered inside <AuthPage /> alongside <RegisterForm />.
 *
 * Props:
 *  - onLoginSuccess: () => void   fired after a successful login
 */
export default function LoginForm({ onLoginSuccess, onOpenPolicy }) {
  const [form] = Form.useForm();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotSubmitting, setForgotSubmitting] = useState(false);
  const [forgotForm] = Form.useForm();
  const { notification } = AntApp.useApp();
  const rememberedEmail = localStorage.getItem("rememberedEmail") || "";
  const rememberedRole = localStorage.getItem("rememberedRole");

  const onFinish = async (values) => {
    try {
      setIsSubmitting(true);
      const response = await loginUser({
        email: values.email,
        password: values.password,
        accountRole: values.accountRole,
      });

      if (response?.token) {
        setStoredToken(response.token, Boolean(values.remember));
      }
      if (response?.user) {
        localStorage.setItem("currentUser", JSON.stringify(response.user));
      }
      localStorage.removeItem("verificationSkipped");
      if (values.remember) {
        localStorage.setItem("rememberedEmail", values.email);
        localStorage.setItem("rememberedRole", values.accountRole);
      } else {
        localStorage.removeItem("rememberedEmail");
        localStorage.removeItem("rememberedRole");
      }

      notification.success({
        message: "Login successful",
        description: response?.message || "Welcome back!",
      });
      form.resetFields(["password"]);
      onLoginSuccess?.();
    } catch (error) {
      notification.error({
        message: "Login failed",
        description: error?.response?.data?.message || "Please check your details and try again.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const requestPasswordReset = async (values) => {
    try {
      setForgotSubmitting(true);
      const response = await forgotPassword(values.email);
      notification.success({
        message: "Check your email",
        description: response?.message || "If an account exists for that email, a password reset link has been sent.",
      });
      forgotForm.resetFields();
      setForgotOpen(false);
    } catch (error) {
      notification.error({
        message: "Reset request failed",
        description: error?.response?.data?.message || "Please try again.",
      });
    } finally {
      setForgotSubmitting(false);
    }
  };

  return (
    <>
    <Form
      form={form}
      layout="vertical"
      name="login"
      className="login-form"
      initialValues={{ email: rememberedEmail, remember: Boolean(rememberedEmail), accountRole: rememberedRole === "admin" ? "admin" : "user" }}
      onFinish={onFinish}
      requiredMark={false}
      autoComplete="off"
    >
      <Form.Item
        label={<span className="login-form-label">Email address</span>}
        name="email"
        rules={[
          { required: true, message: "Please enter your email address." },
          { type: "email", message: "Please enter a valid email address." },
        ]}
      >
        <Input
          size="large"
          prefix={<MailOutlined className="login-form-icon" />}
          placeholder="you@example.com"
          className="login-form-input"
        />
      </Form.Item>

      <Form.Item
        label={<span className="login-form-label">Password</span>}
        name="password"
        rules={[{ required: true, message: "Please enter your password." }]}
      >
        <Input.Password
          size="large"
          prefix={<LockOutlined className="login-form-icon" />}
          placeholder="Enter your password"
          className="login-form-input"
        />
      </Form.Item>

      <Form.Item
        label={<span className="login-form-label">Sign in as</span>}
        name="accountRole"
        rules={[{ required: true, message: "Choose an account type." }]}
      >
        <Select
          size="large"
          options={[
            { value: "user", label: "User" },
            { value: "admin", label: "Administrator" },
          ]}
        />
      </Form.Item>

      <div className="login-form-meta-row">
        <Form.Item name="remember" valuePropName="checked" noStyle>
          <Checkbox className="login-form-remember">Remember me</Checkbox>
        </Form.Item>

        <button type="button" className="login-form-forgot" onClick={() => setForgotOpen(true)}>
          Forgot password?
        </button>
      </div>

      <Form.Item className="login-form-submit-item">
        <Button
          type="primary"
          htmlType="submit"
          size="large"
          block
          loading={isSubmitting}
          disabled={isSubmitting}
          icon={<ArrowRightOutlined />}
          iconPosition="end"
          className="login-form-submit"
        >
          Sign in
        </Button>
      </Form.Item>

      <p className="login-form-policy-note">
        By signing in, you agree to our{" "}
        <button type="button" onClick={onOpenPolicy}>Privacy Policy</button>.
      </p>
    </Form>
    <Modal
      title="Reset your password"
      open={forgotOpen}
      onCancel={() => setForgotOpen(false)}
      footer={null}
      destroyOnClose
    >
      <p>Enter your account email. We will send a secure reset link if the account exists.</p>
      <Form form={forgotForm} layout="vertical" onFinish={requestPasswordReset} initialValues={{ email: rememberedEmail }}>
        <Form.Item
          label="Email address"
          name="email"
          rules={[{ required: true, message: "Please enter your email address." }, { type: "email", message: "Please enter a valid email address." }]}
        >
          <Input prefix={<MailOutlined />} placeholder="you@example.com" />
        </Form.Item>
        <Button type="primary" htmlType="submit" block loading={forgotSubmitting}>
          Send reset link
        </Button>
      </Form>
    </Modal>
    </>
  );
}