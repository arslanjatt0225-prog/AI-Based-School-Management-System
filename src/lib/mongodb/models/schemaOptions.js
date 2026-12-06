/**
 * Shared Mongoose schema options so serialized JSON objects preserve
 * stable string `id` identifiers expected by the existing React frontend.
 */
export function baseSchemaOptions(collection) {
  return {
    collection,
    timestamps: true,
    strict: false,
    versionKey: false,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret) => {
        if (!ret.id && ret._id) {
          ret.id = String(ret._id);
        }
        delete ret._id;
        delete ret.__v;
        delete ret.passwordHash;
        delete ret.tokenHash;
        return ret;
      },
    },
    toObject: {
      virtuals: true,
      transform: (_doc, ret) => {
        if (!ret.id && ret._id) {
          ret.id = String(ret._id);
        }
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  };
}

export const TENANT_SCHOOL_ID_FIELD = {
  type: String,
  required: [true, 'schoolId is required for multi-tenant isolation'],
  trim: true,
  index: true,
};
