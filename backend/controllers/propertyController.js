const { db } = require('../db');
const {
    cleanText,
    validateLength,
    validateEnum,
    validateNumber,
    isValidId
} = require('../utils/validators');

const PROPERTY_TYPES = ['apartment', 'house', 'studio', 'villa'];

// The same columns are returned everywhere, with camelCase names for the frontend
const propertyColumns = `
    p.ID AS id,
    p.LANDLORD_ID AS landlordId,
    p.TITLE AS title,
    p.ADDRESS AS address,
    p.CITY AS city,
    p.PROPERTY_TYPE AS propertyType,
    p.BEDROOMS AS bedrooms,
    p.BATHROOMS AS bathrooms,
    p.AREA_SQM AS areaSqm,
    p.DESCRIPTION AS description,
    p.CREATED_AT AS createdAt
`;

// Validates the body of POST and PUT, returns an error message or null
const validateProperty = (body) => {
    return validateLength(body.title, 'Title', 3, 100)
        || validateLength(body.address, 'Address', 3, 255)
        || validateLength(body.city, 'City', 2, 100)
        || validateEnum(body.propertyType, 'Property type', PROPERTY_TYPES)
        || validateNumber(body.bedrooms, 'Bedrooms', 0, 20, true)
        || validateNumber(body.bathrooms, 'Bathrooms', 0, 20, true)
        || validateNumber(body.areaSqm, 'Area', 1, 100000, false)
        || (body.description && validateLength(body.description, 'Description', 0, 2000))
        || null;
};

// GET /properties  (landlord: own properties, admin: all properties)
const retrieveProperties = async (req, res) => {
    try {
        let query = `SELECT ${propertyColumns} FROM PROPERTIES AS p`;
        const params = [];

        if (req.user.role === 'landlord') {
            query += ` WHERE p.LANDLORD_ID = ?`;
            params.push(req.user.id);
        }

        query += ` ORDER BY p.CREATED_AT DESC`;

        const [properties] = await db.query(query, params);

        return res.status(200).json({
            status: "success",
            results: properties.length,
            data: properties
        });
    } catch (error) {
        return res.status(500).json({
            message: "Database error"
        });
    }
};

// GET /properties/:id
const retrievePropertyById = async (req, res) => {
    if (!isValidId(req.params.id)) {
        return res.status(400).json({ message: "Invalid property ID" });
    }

    try {
        const query = `SELECT ${propertyColumns} FROM PROPERTIES AS p WHERE p.ID = ?`;
        const [properties] = await db.query(query, [Number(req.params.id)]);

        if (properties.length === 0) {
            return res.status(404).json({ message: "Property not found" });
        }

        // A landlord can only see their own property
        if (req.user.role === 'landlord' && properties[0].landlordId !== req.user.id) {
            return res.status(403).json({ message: "This property does not belong to you" });
        }

        return res.status(200).json({
            data: properties[0]
        });
    } catch (error) {
        return res.status(500).json({ message: "Database error" });
    }
};

// POST /properties
const createProperty = async (req, res) => {
    const body = req.body || {};

    const validationError = validateProperty(body);
    if (validationError) {
        return res.status(400).json({ message: validationError });
    }

    try {
        const query = `
            INSERT INTO PROPERTIES
            (LANDLORD_ID, TITLE, ADDRESS, CITY, PROPERTY_TYPE, BEDROOMS, BATHROOMS, AREA_SQM, DESCRIPTION)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `;
        const [result] = await db.query(query, [
            req.user.id, // the owner is always the logged-in landlord
            cleanText(body.title),
            cleanText(body.address),
            cleanText(body.city),
            body.propertyType,
            Number(body.bedrooms),
            Number(body.bathrooms),
            Number(body.areaSqm),
            cleanText(body.description) || null
        ]);

        const [created] = await db.query(
            `SELECT ${propertyColumns} FROM PROPERTIES AS p WHERE p.ID = ?`,
            [result.insertId]
        );

        return res.status(201).json({
            message: "Property created successfully",
            data: created[0]
        });
    } catch (error) {
        return res.status(500).json({ message: "Database error" });
    }
};

// PUT /properties/:id
const updateProperty = async (req, res) => {
    if (!isValidId(req.params.id)) {
        return res.status(400).json({ message: "Invalid property ID" });
    }

    const id = Number(req.params.id);
    const body = req.body || {};

    const validationError = validateProperty(body);
    if (validationError) {
        return res.status(400).json({ message: validationError });
    }

    try {
        const [properties] = await db.query(`SELECT LANDLORD_ID FROM PROPERTIES WHERE ID = ?`, [id]);

        if (properties.length === 0) {
            return res.status(404).json({ message: "Property not found" });
        }
        if (properties[0].LANDLORD_ID !== req.user.id) {
            return res.status(403).json({ message: "This property does not belong to you" });
        }

        const query = `
            UPDATE PROPERTIES
            SET TITLE = ?, ADDRESS = ?, CITY = ?, PROPERTY_TYPE = ?,
                BEDROOMS = ?, BATHROOMS = ?, AREA_SQM = ?, DESCRIPTION = ?
            WHERE ID = ?
        `;
        await db.query(query, [
            cleanText(body.title),
            cleanText(body.address),
            cleanText(body.city),
            body.propertyType,
            Number(body.bedrooms),
            Number(body.bathrooms),
            Number(body.areaSqm),
            cleanText(body.description) || null,
            id
        ]);

        const [updated] = await db.query(`SELECT ${propertyColumns} FROM PROPERTIES AS p WHERE p.ID = ?`, [id]);

        return res.status(200).json({
            message: "Property updated successfully",
            data: updated[0]
        });
    } catch (error) {
        return res.status(500).json({ message: "Database error" });
    }
};

// DELETE /properties/:id
const deleteProperty = async (req, res) => {
    if (!isValidId(req.params.id)) {
        return res.status(400).json({ message: "Invalid property ID" });
    }

    const id = Number(req.params.id);

    try {
        const [properties] = await db.query(`SELECT LANDLORD_ID FROM PROPERTIES WHERE ID = ?`, [id]);

        if (properties.length === 0) {
            return res.status(404).json({ message: "Property not found" });
        }
        if (properties[0].LANDLORD_ID !== req.user.id) {
            return res.status(403).json({ message: "This property does not belong to you" });
        }

        await db.query(`DELETE FROM PROPERTIES WHERE ID = ?`, [id]);

        return res.status(200).json({
            message: "Property deleted successfully"
        });
    } catch (error) {
        // ON DELETE RESTRICT on LEASES: a property with leases cannot be deleted
        if (error.code === 'ER_ROW_IS_REFERENCED_2') {
            return res.status(409).json({
                message: "This property has leases and cannot be deleted"
            });
        }
        return res.status(500).json({ message: "Database error" });
    }
};

module.exports = {
    retrieveProperties,
    retrievePropertyById,
    createProperty,
    updateProperty,
    deleteProperty
};
