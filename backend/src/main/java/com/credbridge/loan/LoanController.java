package com.credbridge.loan;

import com.credbridge.common.Api;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/loans")
public class LoanController {
    public record ApplyRequest(UUID lenderId, Double amount, Integer tenorMonths, String product) {}

    private final LoanService loans;

    public LoanController(LoanService loans) {
        this.loans = loans;
    }

    @GetMapping
    public List<Map<String, Object>> mine() {
        return loans.forSme(Api.smeId());
    }

    @PostMapping
    public Map<String, Object> apply(@RequestBody ApplyRequest req) {
        if (req.lenderId() == null || req.amount() == null) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.BAD_REQUEST, "Choose a lender and an amount");
        }
        return loans.apply(Api.smeId(), req.lenderId(), req.amount(), req.tenorMonths() == null ? 12 : req.tenorMonths(), req.product());
    }
}
