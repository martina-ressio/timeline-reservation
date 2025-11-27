import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import App from "../src/App";

describe("App", () => {
    test("renders title", () => {
        render(<App />);

        const heading = screen.getByText(/Reservation Timeline/i);

        expect(heading).toBeInTheDocument();
    });
});
