import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { App as AntApp, Button, Form, Input } from "antd";
import { LockOutlined } from "@ant-design/icons";
import { resetPassword } from "../DataProvider/AuthDataProvider";
import "./LoginForm.css";

export default function PasswordResetPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { notification } = AntApp.useApp();
  const token = searchParams.get("token");

  const submit = async ({ password }) => {
    if (!token) {
      notification.error({ message: "Invalid reset link", description: "Request a new password reset link." });
      return;
    }
    try {
      setIsSubmitting(true);
      const response = await resetPassword(token, password);
      notification.success({ message: "Password updated", description: response.message });
      navigate("/login", { replace: true });
    } catch (error) {
      notification.error({
        message: "Could not reset password",
        description: error?.response?.data?.message || "Please request a new reset link.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main style={{ minHeight: "70vh", display: "grid", placeItems: "center", padding: "40px 20px" }}>
      <section style={{ width: "min(440px, 100%)", padding: 28, borderRadius: 12, border: "1px solid #e5e9f0", background: "#fff" }}>
        <h1>Choose a new password</h1>
        {!token ? <p>This password reset link is invalid. Request a new link from the sign-in page.</p> : (
          <Form layout="vertical" onFinish={submit}>
            <Form.Item label="New password" name="password" rules={[{ required: true, message: "Enter a new password." }, { min: 8, message: "Password must contain at least 8 characters." }]}>
              <Input.Password size="large" prefix={<LockOutlined />} placeholder="Create a strong password" />
            </Form.Item>
            <Form.Item label="Confirm password" name="confirmPassword" dependencies={["password"]} rules={[{ required: true, message: "Confirm your password." }, ({ getFieldValue }) => ({ validator(_, value) { return value && getFieldValue("password") !== value ? Promise.reject(new Error("Passwords do not match.")) : Promise.resolve(); } })]}>
              <Input.Password size="large" prefix={<LockOutlined />} placeholder="Confirm the new password" />
            </Form.Item>
            <Button className="login-form-submit" type="primary" htmlType="submit" block loading={isSubmitting}>Update password</Button>
          </Form>
        )}
      </section>
    </main>
  );
}
